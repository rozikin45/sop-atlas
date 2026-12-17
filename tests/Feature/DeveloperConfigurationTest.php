<?php

namespace Tests\Feature;

use App\Services\TutorialLibrary;
use Illuminate\Support\Str;
use Tests\TestCase;

class DeveloperConfigurationTest extends TestCase
{
    private string $directory;

    private string $path;

    private string $seedHash;

    protected function setUp(): void
    {
        parent::setUp();
        $this->directory = sys_get_temp_dir().'/atlas-developer-test-'.Str::uuid();
        mkdir($this->directory, 0700, true);
        $this->path = $this->directory.'/library.json';
        $this->seedHash = hash_file('sha256', resource_path('data/lessons.json'));
        config(['atlas.library_path' => $this->path, 'logging.default' => 'null']);
    }

    protected function tearDown(): void
    {
        $this->assertSame($this->seedHash, hash_file('sha256', resource_path('data/lessons.json')));
        foreach (glob($this->directory.'/{,.}*', GLOB_BRACE) as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
        rmdir($this->directory);
        parent::tearDown();
    }

    public function test_configuration_requires_developer_access_before_reading_or_writing(): void
    {
        $this->getJson('/developer/config')->assertUnauthorized();
        $this->putJson('/developer/settings', [])->assertUnauthorized();
        $this->postJson('/developer/categories', [])->assertUnauthorized();
        $this->putJson('/developer/categories/server', [])->assertUnauthorized();
        $this->deleteJson('/developer/categories/server', [])->assertUnauthorized();
        $this->assertFileDoesNotExist($this->path);
    }

    public function test_old_library_normalizes_settings_and_category_order_without_rewriting_seed(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $config = $this->getJson('/developer/config')->assertOk()->assertJsonCount(6, 'categories')
            ->assertJsonPath('settings.name', 'SOP Atlas')->assertJsonPath('categories.0.order', 0)
            ->assertJsonPath('categories.5.order', 5)->assertJsonPath('categories.0.count', 2)
            ->assertJsonPath('settings.atlas_background', '#e9e4d8')
            ->assertJsonPath('settings.atlas_particles', true);
        $categories = collect($config->json('categories'));
        $this->assertSame('tower', $categories->firstWhere('icon', 'server')['portal_style']);
        $this->assertSame('archive', $categories->firstWhere('icon', 'database')['portal_style']);
        $this->assertSame('crystal', $categories->firstWhere('icon', 'network')['portal_style']);
        $this->assertEquals(1, $categories->first()['portal_scale']);
        $this->assertSame(64, strlen($config->json('settings.revision')));
        $this->assertSame(64, strlen($config->json('categories.0.revision')));
        $this->assertFileDoesNotExist($this->path);
        $this->assertArrayNotHasKey('revision', app(TutorialLibrary::class)->snapshot()['settings']);
    }

    public function test_categories_can_grow_reorder_and_rename_without_changing_ids_or_losing_lessons(): void
    {
        $this->withSession(['atlas.developer' => true]);
        for ($i = 1; $i <= 8; $i++) {
            $this->postJson('/developer/categories', $this->category(['name' => 'Bab tambahan '.$i]))
                ->assertCreated()->assertJsonPath('category.order', 5 + $i);
        }
        $created = $this->postJson('/developer/categories', $this->category(['name' => 'Server', 'order' => 0]))
            ->assertCreated()->assertJsonPath('category.id', 'server-2')->assertJsonCount(15, 'data.categories');
        $id = $created->json('category.id');
        $updated = $this->putJson('/developer/categories/'.$id, $this->category(['name' => 'Bab berganti nama', 'order' => 100]) + ['revision' => $created->json('category.revision'), 'id' => 'changed'])
            ->assertOk()->assertJsonPath('category.id', $id)->assertJsonPath('category.name', 'Bab berganti nama')
            ->assertJsonPath('data.categories.14.id', $id)->assertJsonCount(11, 'data.lessons');
        $this->assertSame(15, (new TutorialLibrary)->categories()->count());
        $this->assertNotSame($created->json('category.revision'), $updated->json('category.revision'));
        $this->get('/')->assertOk()->assertViewHas('boot', fn ($boot) => count($boot['categories']) === 15);
    }

    public function test_nonempty_category_cannot_be_deleted_and_empty_category_deletes_without_losing_notes(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $config = $this->getJson('/developer/config')->assertOk();
        $revision = collect($config->json('categories'))->firstWhere('id', 'server')['revision'];
        $this->deleteJson('/developer/categories/server', ['revision' => $revision])
            ->assertUnprocessable()->assertJsonValidationErrors('category');
        $this->assertCount(11, app(TutorialLibrary::class)->lessons());
        $created = $this->postJson('/developer/categories', $this->category())->assertCreated();
        $this->deleteJson('/developer/categories/'.$created->json('category.id'), ['revision' => $created->json('category.revision')])
            ->assertOk()->assertJsonCount(6, 'data.categories')->assertJsonCount(11, 'data.lessons');
    }

    public function test_category_changes_reject_stale_revisions_and_unsafe_style_or_icon_values(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $created = $this->postJson('/developer/categories', $this->category())->assertCreated();
        $id = $created->json('category.id');
        $revision = $created->json('category.revision');
        $this->putJson('/developer/categories/'.$id, $this->category(['name' => 'Versi terbaru']) + ['revision' => $revision])->assertOk();
        $this->putJson('/developer/categories/'.$id, $this->category() + ['revision' => $revision])->assertConflict();
        $this->deleteJson('/developer/categories/'.$id, ['revision' => $revision])->assertConflict();
        $this->postJson('/developer/categories', $this->category(['color' => 'red;position:fixed', 'icon' => '<script>', 'order' => -1]))
            ->assertUnprocessable()->assertJsonValidationErrors(['color', 'icon', 'order']);
        $this->postJson('/developer/categories', $this->category(['name' => '', 'description' => str_repeat('a', 501)]))
            ->assertUnprocessable()->assertJsonValidationErrors(['name', 'description']);
    }

    public function test_site_identity_persists_and_rejects_stale_writes_without_exposing_revisions_publicly(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $settings = $this->getJson('/developer/config')->assertOk()->json('settings');
        $updated = $this->putJson('/developer/settings', array_replace($settings, ['name' => 'Atlas bersama', 'intro_title' => 'Halo pembaca.']))
            ->assertOk()->assertJsonPath('settings.name', 'Atlas bersama')->assertJsonPath('data.settings.intro_title', 'Halo pembaca.');
        $this->assertNotSame($settings['revision'], $updated->json('settings.revision'));
        $this->putJson('/developer/settings', $settings)->assertConflict();
        $this->assertSame('Atlas bersama', (new TutorialLibrary)->snapshot()['settings']['name']);
        foreach (['/', '/library'] as $page) {
            $this->get($page)->assertOk()->assertViewHas('boot', fn ($boot) => $boot['settings']['name'] === 'Atlas bersama'
                && ! array_key_exists('revision', $boot['settings']));
        }
        $stored = json_decode(file_get_contents($this->path), true);
        $this->assertArrayNotHasKey('revision', $stored['settings']);
        $this->assertArrayNotHasKey('revision', $stored['categories'][0]);
    }

    public function test_site_identity_is_escaped_in_html_and_bootstrap_json(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $settings = $this->getJson('/developer/config')->assertOk()->json('settings');
        $this->putJson('/developer/settings', array_replace($settings, [
            'name' => '<script>alert(1)</script>',
            'intro_title' => '</script><img src=x onerror=alert(1)>',
        ]))->assertOk();
        foreach (['/', '/library'] as $url) {
            $this->get($url)->assertOk()
                ->assertSee('&lt;script&gt;alert(1)&lt;/script&gt;', false)
                ->assertDontSee('<script>alert(1)</script>', false)
                ->assertDontSee('<img src=x onerror=alert(1)>', false);
        }
    }

    public function test_site_identity_requires_complete_bounded_text(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $settings = $this->getJson('/developer/config')->assertOk()->json('settings');
        $this->putJson('/developer/settings', array_replace($settings, ['name' => str_repeat('a', 81), 'intro_description' => '']))
            ->assertUnprocessable()->assertJsonValidationErrors(['name', 'intro_description']);
        $this->assertFileDoesNotExist($this->path);
    }

    public function test_legacy_editor_session_can_manage_developer_configuration_and_logout_revokes_both_keys(): void
    {
        $this->withSession(['atlas.editor' => true])->getJson('/developer/config')->assertOk();
        $this->get('/')->assertOk()->assertViewHas('boot', fn ($boot) => $boot['developer'] === true);
        $this->postJson('/developer/logout')->assertOk()->assertSessionMissing('atlas.editor')->assertSessionMissing('atlas.developer');
        $this->getJson('/developer/config')->assertUnauthorized();
    }

    public function test_developer_can_customize_and_reload_atlas_palette_and_portal_visuals(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $settings = $this->getJson('/developer/config')->assertOk()->json('settings');
        $saved = $this->putJson('/developer/settings', array_replace($settings, [
            'atlas_background' => '#112233', 'atlas_paper' => '#FEDCBA',
            'atlas_cover' => '#665544', 'atlas_accent' => '#AA9933', 'atlas_particles' => false,
        ]))->assertOk()->assertJsonPath('data.settings.atlas_paper', '#fedcba')
            ->assertJsonPath('data.settings.atlas_particles', false);
        $this->assertNotSame($settings['revision'], $saved->json('settings.revision'));
        $this->putJson('/developer/settings', $settings)->assertConflict();
        $created = $this->postJson('/developer/categories', $this->category([
            'icon' => 'cpu', 'portal_style' => 'crystal', 'portal_scale' => 1.15,
        ]))->assertCreated()->assertJsonPath('category.portal_style', 'crystal')
            ->assertJsonPath('category.portal_scale', 1.15);
        $chapter = collect((new TutorialLibrary)->configuration()['categories'])->firstWhere('id', $created->json('category.id'));
        $this->assertSame('crystal', $chapter['portal_style']);
        $this->assertSame(1.15, $chapter['portal_scale']);
        $this->assertSame('cpu', $chapter['icon']);
        $this->assertFalse((new TutorialLibrary)->snapshot()['settings']['atlas_particles']);
    }

    public function test_omitted_visual_fields_preserve_existing_customization_on_old_payloads(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $created = $this->postJson('/developer/categories', $this->category([
            'portal_style' => 'archive', 'portal_scale' => 0.9,
        ]))->assertCreated();
        $this->putJson('/developer/categories/'.$created->json('category.id'), $this->category(['name' => 'Nama baru']) + [
            'revision' => $created->json('category.revision'),
        ])->assertOk()->assertJsonPath('category.portal_style', 'archive')->assertJsonPath('category.portal_scale', 0.9);
        $settings = $this->getJson('/developer/config')->assertOk()->json('settings');
        $saved = $this->putJson('/developer/settings', array_replace($settings, [
            'atlas_background' => '#123456', 'atlas_particles' => false,
        ]))->assertOk()->json('settings');
        $oldPayload = array_intersect_key($saved, array_flip([
            'name', 'tagline', 'intro_title', 'intro_highlight', 'intro_description', 'revision',
        ]));
        $oldPayload['name'] = 'Nama dari formulir lama';
        $this->putJson('/developer/settings', $oldPayload)->assertOk()
            ->assertJsonPath('settings.atlas_background', '#123456')->assertJsonPath('settings.atlas_particles', false);
    }

    public function test_visual_fields_reject_unsafe_or_out_of_bounds_values(): void
    {
        $this->withSession(['atlas.developer' => true]);
        foreach ([['portal_style' => 'script'], ['portal_scale' => 0.79], ['portal_scale' => 1.21], ['portal_scale' => 'NaN']] as $invalid) {
            $this->postJson('/developer/categories', $this->category($invalid))->assertUnprocessable()
                ->assertJsonValidationErrors(array_keys($invalid));
        }
        $settings = $this->getJson('/developer/config')->assertOk()->json('settings');
        $this->putJson('/developer/settings', array_replace($settings, [
            'atlas_background' => 'url(javascript:alert(1))', 'atlas_paper' => '#fff',
            'atlas_cover' => 'red', 'atlas_accent' => '#12345678', 'atlas_particles' => 'yes',
        ]))->assertUnprocessable()->assertJsonValidationErrors([
            'atlas_background', 'atlas_paper', 'atlas_cover', 'atlas_accent', 'atlas_particles',
        ]);
        $this->assertFileDoesNotExist($this->path);
    }

    private function category(array $overrides = []): array
    {
        return array_replace(['name' => 'Bab baru', 'description' => 'Kumpulan catatan untuk pembaca.', 'color' => '#AABBCC', 'icon' => 'book-open'], $overrides);
    }
}
