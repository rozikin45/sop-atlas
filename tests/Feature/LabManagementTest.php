<?php

namespace Tests\Feature;

use App\Services\LabLibrary;
use App\Services\TutorialLibrary;
use Illuminate\Support\Str;
use Tests\TestCase;

class LabManagementTest extends TestCase
{
    private string $directory;

    private string $path;

    private string $seedHash;

    protected function setUp(): void
    {
        parent::setUp();
        $this->directory = sys_get_temp_dir().'/atlas-labs-test-'.Str::uuid();
        mkdir($this->directory, 0700, true);
        $this->path = $this->directory.'/labs.json';
        $this->seedHash = hash_file('sha256', resource_path('data/labs.json'));
        config(['atlas.labs_path' => $this->path, 'atlas.library_path' => $this->directory.'/library.json']);
    }

    protected function tearDown(): void
    {
        $this->assertSame($this->seedHash, hash_file('sha256', resource_path('data/labs.json')));
        foreach (glob($this->directory.'/{,.}*', GLOB_BRACE) as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
        rmdir($this->directory);
        parent::tearDown();
    }

    private function lab(): array
    {
        return [
            'title' => 'Dasar Git', 'summary' => 'Buat repositori dan periksa statusnya.',
            'category_id' => 'toolbox', 'lesson_id' => null, 'difficulty' => 'pemula', 'duration' => 5,
            'published' => false, 'initial_message' => 'Belum ada repositori.', 'success_message' => 'Repositori siap.',
            'conditions' => [['id' => 'ready', 'label' => 'Repositori tersedia', 'initial' => false]],
            'goals' => [['id' => 'initialize', 'title' => 'Buat repositori', 'description' => 'Inisialisasi Git.', 'hint' => 'Jalankan git init.', 'command' => 'git init']],
            'commands' => [['inputs' => ['git init'], 'output' => 'Initialized empty Git repository', 'kind' => 'success', 'when' => [], 'effects' => [['condition_id' => 'ready', 'value' => true]], 'completes' => ['initialize'], 'invalidates' => []]],
            'success_when' => [['condition_id' => 'ready', 'value' => true]],
        ];
    }

    public function test_all_management_endpoints_require_authentication_before_storage_access(): void
    {
        $this->getJson('/developer/labs')->assertUnauthorized();
        $this->getJson('/developer/labs/repair-nginx')->assertUnauthorized();
        $this->postJson('/developer/labs', [])->assertUnauthorized();
        $this->putJson('/developer/labs/repair-nginx', [])->assertUnauthorized();
        $this->deleteJson('/developer/labs/repair-nginx', [])->assertUnauthorized();
        $this->postJson('/developer/labs/preview', [])->assertUnauthorized();
        $this->assertFileDoesNotExist($this->path);
    }

    public function test_seed_is_public_but_management_responses_are_private(): void
    {
        $this->assertSame(['repair-nginx'], array_column(app(LabLibrary::class)->summaries(), 'id'));
        $this->withSession(['atlas.developer' => true]);
        $this->getJson('/developer/labs')->assertOk()->assertJsonCount(1, 'labs')->assertJsonPath('labs.0.id', 'repair-nginx')->assertHeader('Cache-Control', 'no-store, private');
        $this->getJson('/developer/labs/repair-nginx')->assertOk()->assertJsonPath('id', 'repair-nginx')->assertJsonStructure(['revision', 'commands', 'conditions', 'goals']);
        $this->assertFileDoesNotExist($this->path);
    }

    public function test_create_publish_update_and_delete_preserve_stable_ids_and_other_labs(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $created = $this->postJson('/developer/labs', $this->lab())->assertCreated()->assertJsonPath('lab.id', 'dasar-git')->assertJsonCount(1, 'labs');
        $this->assertFileExists($this->path);
        $this->get('/labs/dasar-git')->assertNotFound();
        $draft = $created->json('lab');
        $published = $this->putJson('/developer/labs/dasar-git', [...$this->lab(), 'title' => 'Belajar Git', 'published' => true, 'revision' => $draft['revision']])->assertOk()->assertJsonPath('lab.id', 'dasar-git')->assertJsonCount(2, 'labs');
        $this->get('/labs/dasar-git')->assertOk();
        $this->assertSame('Belajar Git', app(LabLibrary::class)->find('dasar-git')['title']);
        $this->deleteJson('/developer/labs/dasar-git', ['revision' => $published->json('lab.revision')])->assertOk()->assertJsonCount(1, 'labs');
        $this->get('/labs/dasar-git')->assertNotFound();
        $this->assertSame('Repair Nginx', app(LabLibrary::class)->find('repair-nginx')['title']);
    }

    public function test_generated_slug_stays_valid_after_truncation_and_collision(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $title = str_repeat('a', 79).' '.str_repeat('b', 80);
        $attributes = [...$this->lab(), 'title' => $title, 'published' => true];
        $base = str_repeat('a', 79);
        $first = $this->postJson('/developer/labs', $attributes)->assertCreated()->assertJsonPath('lab.id', $base)->json('lab');
        $this->postJson('/developer/labs', $attributes)->assertCreated()->assertJsonPath('lab.id', $base.'-2');
        $this->get('/labs/'.$base)->assertOk();
        $this->getJson('/developer/labs/'.$base)->assertOk()->assertJsonPath('revision', $first['revision']);
        $fallback = $this->postJson('/developer/labs', [...$this->lab(), 'title' => '✨'])->assertCreated()->assertJsonPath('lab.id', 'latihan')->json('lab');
        $this->getJson('/developer/labs/'.$fallback['id'])->assertOk()->assertJsonPath('revision', $fallback['revision']);
    }

    public function test_draft_is_omitted_even_when_public_page_has_developer_session(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $this->postJson('/developer/labs', $this->lab())->assertCreated();
        $this->get('/labs/dasar-git')->assertNotFound();
        $this->getJson('/developer/labs/dasar-git')->assertOk()->assertJsonPath('published', false);
    }

    public function test_conflicting_updates_and_deletes_do_not_overwrite_newer_data(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $lab = $this->postJson('/developer/labs', $this->lab())->assertCreated()->json('lab');
        $new = $this->putJson('/developer/labs/'.$lab['id'], [...$this->lab(), 'summary' => 'Revisi baru.', 'revision' => $lab['revision']])->assertOk()->json('lab');
        $hash = hash_file('sha256', $this->path);
        $this->putJson('/developer/labs/'.$lab['id'], [...$this->lab(), 'revision' => $lab['revision']])->assertConflict();
        $this->deleteJson('/developer/labs/'.$lab['id'], ['revision' => $lab['revision']])->assertConflict();
        $this->assertSame($hash, hash_file('sha256', $this->path));
        $this->assertNotSame($lab['revision'], $new['revision']);
    }

    public function test_preview_uses_validation_and_does_not_save_or_publish(): void
    {
        $this->withSession(['atlas.editor' => true]);
        $this->postJson('/developer/labs/preview', $this->lab())->assertOk()->assertJsonPath('lab.id', 'preview')->assertJsonPath('lab.commands.0.inputs.0', 'git init');
        $this->assertFileDoesNotExist($this->path);
        $this->assertCount(1, app(LabLibrary::class)->managed());
        $this->postJson('/developer/labs/preview', [...$this->lab(), 'category_id' => 'absent'])->assertUnprocessable()->assertJsonValidationErrors(['category_id']);
    }

    public function test_unknown_references_duplicate_ids_and_unreachable_goals_are_rejected(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $lab = $this->lab();
        $lab['commands'][0]['effects'][0]['condition_id'] = 'unknown';
        $this->postJson('/developer/labs', $lab)->assertUnprocessable()->assertJsonValidationErrors(['commands.0.effects']);
        $lab = $this->lab();
        $lab['commands'][0]['completes'] = ['unknown'];
        $this->postJson('/developer/labs', $lab)->assertUnprocessable()->assertJsonValidationErrors(['commands.0.completes']);
        $lab = $this->lab();
        $lab['goals'][] = $lab['goals'][0];
        $this->postJson('/developer/labs', $lab)->assertUnprocessable()->assertJsonValidationErrors(['goals']);
        $lab = $this->lab();
        $lab['commands'][0]['completes'] = [];
        $this->postJson('/developer/labs', $lab)->assertUnprocessable()->assertJsonValidationErrors(['goals.0.id']);
        $lab = $this->lab();
        $lab['goals'][0]['command'] = 'git status';
        $this->postJson('/developer/labs', $lab)->assertUnprocessable()->assertJsonValidationErrors(['goals.0.command']);
        $this->assertFileDoesNotExist($this->path);
    }

    public function test_command_normalization_conditional_variants_and_operator_rejection(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $lab = $this->lab();
        $lab['commands'][0]['inputs'] = ['  sudo   git init  '];
        $lab['commands'][0]['when'] = [['condition_id' => 'ready', 'value' => false]];
        $second = $lab['commands'][0];
        $second['when'][0]['value'] = true;
        $second['output'] = 'Reinitialized existing Git repository';
        $lab['commands'][] = $second;
        $this->postJson('/developer/labs/preview', $lab)->assertOk()->assertJsonPath('lab.commands.0.inputs.0', 'git init');
        $lab['commands'][1]['when'][0]['value'] = false;
        $this->postJson('/developer/labs/preview', $lab)->assertUnprocessable()->assertJsonValidationErrors(['commands.1.inputs']);
        $unicode = $this->lab();
        $unicode['commands'][0]['inputs'] = ["\u{FEFF}sudo\u{00a0}git\u{2003}init\u{00a0}"];
        $this->postJson('/developer/labs/preview', $unicode)->assertOk()->assertJsonPath('lab.commands.0.inputs.0', 'git init');
        $unicode['commands'][] = $this->lab()['commands'][0];
        $this->postJson('/developer/labs/preview', $unicode)->assertUnprocessable()->assertJsonValidationErrors(['commands.1.inputs']);
        foreach (['git init; id', 'git init && id', 'git init | cat', 'echo $(id)', 'echo `id`', "git init\ngit status", 'help', 'sudo clear'] as $input) {
            $bad = $this->lab();
            $bad['commands'][0]['inputs'] = [$input];
            $this->postJson('/developer/labs', $bad)->assertUnprocessable()->assertJsonValidationErrors(['commands.0.inputs']);
        }
    }

    public function test_deleted_associations_do_not_break_existing_lab_and_cannot_be_newly_selected(): void
    {
        $this->withSession(['atlas.developer' => true]);
        $library = app(TutorialLibrary::class);
        $lesson = $library->editable('repair-nginx');
        $library->delete('repair-nginx', $lesson['revision']);
        $this->assertSame('repair-nginx', app(LabLibrary::class)->find('repair-nginx')['id']);
        $this->get('/labs/repair-nginx')->assertOk();
        $this->postJson('/developer/labs', [...$this->lab(), 'lesson_id' => 'repair-nginx'])->assertUnprocessable()->assertJsonValidationErrors(['lesson_id']);
    }

    public function test_storage_corruption_fails_without_replacing_the_file(): void
    {
        file_put_contents($this->path, '{bad-json');
        $this->withSession(['atlas.developer' => true]);
        $this->getJson('/developer/labs')->assertStatus(500);
        $this->postJson('/developer/labs', $this->lab())->assertStatus(500);
        $this->assertSame('{bad-json', file_get_contents($this->path));
    }
}
