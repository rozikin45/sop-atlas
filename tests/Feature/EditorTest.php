<?php

namespace Tests\Feature;

use App\Services\TutorialLibrary;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Tests\TestCase;

class EditorTest extends TestCase
{
    private string $libraryDirectory;

    private string $libraryPath;

    private string $seedHash;

    protected function setUp(): void
    {
        parent::setUp();
        $this->libraryDirectory = sys_get_temp_dir().'/atlas-editor-test-'.Str::uuid();
        mkdir($this->libraryDirectory, 0700, true);
        $this->libraryPath = $this->libraryDirectory.'/library.json';
        $this->seedHash = hash_file('sha256', resource_path('data/lessons.json'));
        config([
            'atlas.library_path' => $this->libraryPath,
            'logging.default' => 'null',
            'atlas.editor_password_hash' => password_hash('correct-password', PASSWORD_BCRYPT, ['cost' => 4]),
        ]);
        RateLimiter::clear('atlas-editor-login:'.hash('sha256', '127.0.0.1'));
    }

    protected function tearDown(): void
    {
        $this->assertSame($this->seedHash, hash_file('sha256', resource_path('data/lessons.json')), 'Editor requests must never mutate the seed library.');

        foreach (glob($this->libraryDirectory.'/{,.}*', GLOB_BRACE) as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
        rmdir($this->libraryDirectory);
        parent::tearDown();
    }

    public function test_editor_routes_require_authentication_before_reading_or_changing_material(): void
    {
        $id = app(TutorialLibrary::class)->lessons()->first()['id'];

        $this->getJson('/developer/lessons/'.$id)->assertUnauthorized();
        $this->postJson('/developer/lessons', $this->attributes())->assertUnauthorized();
        $this->putJson('/developer/lessons/'.$id, $this->attributes())->assertUnauthorized();
        $this->deleteJson('/developer/lessons/'.$id, [])->assertUnauthorized();
        $this->postJson('/developer/preview', ['content' => '# secret'])->assertUnauthorized();
        $this->postJson('/developer/logout')->assertUnauthorized();
        $this->assertFileDoesNotExist($this->libraryPath);
    }

    public function test_developer_login_has_no_default_password_and_rotates_csrf_on_logout(): void
    {
        config(['atlas.editor_password_hash' => null]);
        $this->postJson('/developer/login', ['password' => 'correct-password'])->assertStatus(503);
        config(['atlas.editor_password_hash' => password_hash('correct-password', PASSWORD_BCRYPT, ['cost' => 4])]);
        $this->postJson('/developer/login', ['password' => 'wrong-password'])->assertUnauthorized()->assertSessionMissing('atlas.developer');

        $login = $this->withSession(['_token' => 'old-token'])
            ->postJson('/developer/login', ['password' => 'correct-password'])
            ->assertOk()->assertJsonPath('authenticated', true)->assertJsonStructure(['csrf'])->assertSessionHas('atlas.developer', true);
        $this->assertNotSame('old-token', $login->json('csrf'));
        $token = $login->json('csrf');

        $logout = $this->postJson('/developer/logout')->assertOk()->assertJsonPath('authenticated', false)
            ->assertSessionMissing('atlas.developer')->assertSessionMissing('atlas.editor');
        $this->assertNotSame($token, $logout->json('csrf'));
    }

    public function test_failed_login_attempts_are_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/developer/login', ['password' => 'wrong-password'])->assertUnauthorized();
        }

        $this->postJson('/developer/login', ['password' => 'correct-password'])->assertStatus(429)->assertHeader('Retry-After');
    }

    public function test_editor_can_create_read_update_and_delete_material_in_runtime_storage(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $library = app(TutorialLibrary::class);
        $count = $library->lessons()->count();
        $maxOrder = $library->lessons()->max('order');

        $created = $this->postJson('/developer/lessons', $this->attributes() + ['id' => 'untrusted-id', 'extra' => 'discard-me'])
            ->assertCreated()->assertJsonCount($count + 1, 'data.lessons')->assertJsonPath('lesson.order', $maxOrder + 1);
        $id = $created->json('lesson.id');
        $this->assertTrue(Str::isUuid($id));
        $this->assertFileExists($this->libraryPath);
        $this->assertArrayNotHasKey('content', $created->json('data.lessons.0'));
        $this->assertArrayNotHasKey('extra', $created->json('lesson'));
        $this->assertSame('Catatan baru', (new TutorialLibrary)->find($id)['title']);
        $this->assertSame($count + 1, $library->lessons()->count(), 'An existing service instance must see saved changes.');

        $entry = $this->getJson('/developer/lessons/'.$id)->assertOk()->assertJsonStructure([
            'id', 'category_id', 'title', 'summary', 'duration', 'difficulty', 'tags', 'content', 'order', 'draft', 'revision',
        ])->json();
        $this->assertSame(64, strlen($entry['revision']));
        $updated = $this->putJson('/developer/lessons/'.$id, $this->attributes(['title' => 'Catatan revisi', 'category_id' => 'database', 'draft' => true]) + ['revision' => $entry['revision']])
            ->assertOk()->assertJsonPath('lesson.id', $id)->assertJsonPath('lesson.title', 'Catatan revisi')->assertJsonPath('lesson.draft', true);
        $this->assertNotSame($entry['revision'], $updated->json('lesson.revision'));
        $this->assertSame('Catatan revisi', (new TutorialLibrary)->find($id)['title']);
        $stored = json_decode(file_get_contents($this->libraryPath), true);
        $saved = collect($stored['lessons'])->firstWhere('id', $id);
        $this->assertArrayNotHasKey('revision', $saved);
        $this->assertArrayNotHasKey('extra', $saved);

        $this->deleteJson('/developer/lessons/'.$id, ['revision' => $updated->json('lesson.revision')])
            ->assertOk()->assertJsonPath('deleted', $id)->assertJsonCount($count, 'data.lessons');
        $this->getJson('/developer/lessons/'.$id)->assertNotFound();
        $this->assertSame($count, (new TutorialLibrary)->lessons()->count());
    }

    public function test_stale_revisions_cannot_overwrite_or_delete_newer_material(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $created = $this->postJson('/developer/lessons', $this->attributes())->assertCreated();
        $id = $created->json('lesson.id');
        $revision = $created->json('lesson.revision');

        $this->putJson('/developer/lessons/'.$id, $this->attributes(['title' => 'Versi terbaru']) + ['revision' => $revision])->assertOk();
        $this->putJson('/developer/lessons/'.$id, $this->attributes(['title' => 'Versi lama']) + ['revision' => $revision])
            ->assertConflict()->assertJsonPath('message', 'Materi telah diubah di sesi lain. Muat ulang materi sebelum menyimpan atau menghapus.');
        $this->deleteJson('/developer/lessons/'.$id, ['revision' => $revision])->assertConflict();
        $this->assertSame('Versi terbaru', (new TutorialLibrary)->find($id)['title']);
    }

    public function test_editor_validates_category_bounds_and_revision(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $this->postJson('/developer/lessons', $this->attributes([
            'category_id' => 'unknown', 'title' => str_repeat('a', 161), 'summary' => str_repeat('b', 501),
            'duration' => 241, 'difficulty' => 'expert', 'tags' => [str_repeat('c', 41)], 'content' => '', 'draft' => 'invalid',
        ]))->assertUnprocessable()->assertJsonValidationErrors(['category_id', 'title', 'summary', 'duration', 'difficulty', 'tags.0', 'content', 'draft']);
        $this->assertFileDoesNotExist($this->libraryPath);
        $id = app(TutorialLibrary::class)->lessons()->first()['id'];
        $this->putJson('/developer/lessons/'.$id, $this->attributes())->assertUnprocessable()->assertJsonValidationErrors('revision');
        $this->deleteJson('/developer/lessons/'.$id, ['revision' => 'wrong'])->assertUnprocessable()->assertJsonValidationErrors('revision');
    }

    public function test_preview_uses_safe_markdown_and_accepts_an_empty_draft(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $content = '# Judul'."\n\n".'**tebal**'."\n\n".'<script>alert(1)</script>'."\n\n".'[tautan](javascript:alert%281%29)';
        $preview = $this->postJson('/developer/preview', ['content' => $content])->assertOk();
        $html = $preview->json('html');
        $this->assertSame(app(TutorialLibrary::class)->render($content), $html);
        $this->assertStringContainsString('<strong>tebal</strong>', $html);
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringNotContainsString('href="javascript:', $html);
        $this->postJson('/developer/preview', ['content' => ''])->assertOk()->assertJsonPath('html', '');
    }

    public function test_storage_failures_return_a_safe_error_and_keep_the_seed_unchanged(): void
    {
        $this->withSession(['atlas.developer' => true]);
        file_put_contents($this->libraryDirectory.'/not-a-directory', 'occupied');
        config(['atlas.library_path' => $this->libraryDirectory.'/not-a-directory/library.json']);
        $this->postJson('/developer/lessons', $this->attributes())->assertStatus(500)
            ->assertExactJson(['message' => 'Materi belum dapat diproses. Periksa izin penyimpanan server dan coba lagi.']);
        $this->assertFileDoesNotExist($this->libraryPath);
    }

    public function test_editor_password_command_saves_only_a_quoted_hash_with_hidden_confirmation(): void
    {
        $environmentPath = $this->libraryDirectory.'/.env';
        file_put_contents($environmentPath, "APP_NAME=Atlas\nATLAS_EDITOR_PASSWORD_HASH='old-hash'\nUNRELATED=value\n");
        chmod($environmentPath, 0640);
        $this->app->useEnvironmentPath($this->libraryDirectory);

        $this->artisan('atlas:developer-password')
            ->expectsQuestion('Kata sandi developer baru (12–72 karakter)', 'replacement-password')
            ->expectsQuestion('Ulangi kata sandi developer', 'replacement-password')
            ->expectsOutputToContain('Kata sandi developer berhasil diperbarui.')
            ->assertSuccessful();

        $contents = file_get_contents($environmentPath);
        $this->assertStringContainsString("APP_NAME=Atlas\n", $contents);
        $this->assertStringContainsString("UNRELATED=value\n", $contents);
        $this->assertStringNotContainsString('replacement-password', $contents);
        $this->assertSame(1, preg_match("/^ATLAS_EDITOR_PASSWORD_HASH='([^']+)'$/m", $contents, $matches));
        $this->assertTrue(password_verify('replacement-password', $matches[1]));
        clearstatcache(true, $environmentPath);
        $this->assertSame(0640, fileperms($environmentPath) & 0777);
    }

    public function test_editor_password_command_rejects_mismatched_confirmation_without_changes(): void
    {
        $environmentPath = $this->libraryDirectory.'/.env';
        file_put_contents($environmentPath, "APP_NAME=Atlas\n");
        $this->app->useEnvironmentPath($this->libraryDirectory);

        $this->artisan('atlas:editor-password')
            ->expectsQuestion('Kata sandi developer baru (12–72 karakter)', 'replacement-password')
            ->expectsQuestion('Ulangi kata sandi developer', 'different-password')
            ->expectsOutputToContain('Konfirmasi kata sandi tidak cocok.')
            ->assertFailed();

        $this->assertSame("APP_NAME=Atlas\n", file_get_contents($environmentPath));
    }

    private function attributes(array $overrides = []): array
    {
        return array_replace([
            'category_id' => 'server',
            'title' => 'Catatan baru',
            'summary' => 'Ringkasan catatan yang dibuat dari dashboard.',
            'duration' => 10,
            'difficulty' => 'pemula',
            'tags' => ['catatan', 'linux'],
            'content' => '# Catatan baru'."\n\n".'Isi materi **Markdown**.',
            'draft' => false,
        ], $overrides);
    }
}
