<?php

namespace Tests\Feature;

use App\Services\TutorialLibrary;
use Illuminate\Support\Str;
use Tests\TestCase;

class LabTest extends TestCase
{
    private string $libraryDirectory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->libraryDirectory = sys_get_temp_dir().'/atlas-lab-test-'.Str::uuid();
        mkdir($this->libraryDirectory, 0700, true);
        config(['atlas.library_path' => $this->libraryDirectory.'/library.json']);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->libraryDirectory.'/{,.}*', GLOB_BRACE) as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
        rmdir($this->libraryDirectory);
        parent::tearDown();
    }

    public function test_repair_nginx_lab_uses_the_shared_public_shell_and_lesson_metadata(): void
    {
        $lesson = app(TutorialLibrary::class)->find('repair-nginx');
        $this->assertSame('/labs/repair-nginx', route('labs.repair-nginx', absolute: false));

        $this->get('/labs/repair-nginx')
            ->assertOk()
            ->assertViewHas('page', 'lab')
            ->assertViewHas('boot', fn ($boot) => $boot['page'] === 'lab'
                && $boot['lab']['id'] === 'repair-nginx'
                && $boot['lab']['lessonId'] === $lesson['id']
                && $boot['lab']['lessonTitle'] === $lesson['title']
                && $boot['lab']['lessonUrl'] === '/lessons/repair-nginx'
                && $boot['lab']['backUrl'] === '/labs'
                && count($boot['lab']['goals']) === 4
                && count($boot['lab']['commands']) > 0
                && $boot['developer'] === false
                && ! array_key_exists('content', $boot['lessons'][0]))
            ->assertSee('id="atlas-lab-root"', false)
            ->assertSee('href="#atlas-lab-root"', false)
            ->assertSee('role="status"', false)
            ->assertSee('<noscript>', false)
            ->assertSee('href="/labs"', false)
            ->assertSee('id="lesson-dialog"', false)
            ->assertSeeInOrder(['data-nav="lab"', 'aria-current="page"', 'Lab interaktif'], false)
            ->assertSee('Versi 1.1')
            ->assertDontSee('id="world-container"', false)
            ->assertDontSee('id="lesson-grid"', false);
    }

    public function test_lab_links_are_shared_without_loading_lab_boot_on_existing_pages(): void
    {
        $chapter = app(TutorialLibrary::class)->categories()->first();

        foreach (['/', '/library', '/subatlas/'.$chapter['id']] as $url) {
            $this->get($url)
                ->assertOk()
                ->assertViewHas('boot', fn ($boot) => ! array_key_exists('lab', $boot))
                ->assertSee('href="'.route('labs.index').'"', false)
                ->assertSee('data-nav="lab"', false)
                ->assertDontSee('id="atlas-lab-root"', false);
        }
    }

    public function test_lab_survives_a_removed_lesson_without_a_broken_reader_link(): void
    {
        $library = app(TutorialLibrary::class);
        $lesson = $library->editable('repair-nginx');
        $library->delete('repair-nginx', $lesson['revision']);

        $this->get('/labs/repair-nginx')
            ->assertOk()
            ->assertViewHas('boot', fn ($boot) => $boot['lab']['id'] === 'repair-nginx'
                && $boot['lab']['lessonId'] === null
                && $boot['lab']['lessonTitle'] === null
                && $boot['lab']['lessonUrl'] === null
                && $boot['lab']['backUrl'] === '/labs')
            ->assertSee('id="atlas-lab-root"', false);
    }

    public function test_catalog_lists_public_labs_without_full_scenarios_and_filters_without_javascript(): void
    {
        $this->get('/labs')->assertOk()
            ->assertViewHas('page', 'labs')
            ->assertSee('Ruang <em>percobaan.</em>', false)
            ->assertSee('id="lab-catalog"', false)
            ->assertSee('href="/labs/repair-nginx"', false)
            ->assertViewHas('boot', fn ($boot) => count($boot['labs']) === 1
                && count($boot['catalogLabs']) === 1
                && ! array_key_exists('commands', $boot['labs'][0])
                && ! array_key_exists('lab', $boot));
        $this->get('/labs?q=nginx')->assertOk()->assertViewHas('boot', fn ($boot) => count($boot['catalogLabs']) === 1);
        $this->get('/labs?q=missing')->assertOk()->assertViewHas('boot', fn ($boot) => count($boot['catalogLabs']) === 0);
        $this->get('/labs?difficulty=lanjutan')->assertOk()->assertViewHas('boot', fn ($boot) => count($boot['catalogLabs']) === 0);
        $this->get('/labs?category=missing')->assertOk()->assertViewHas('boot', fn ($boot) => count($boot['catalogLabs']) === 0);
        $this->get('/labs?q[]=invalid')->assertOk();
    }

    public function test_unknown_labs_and_command_execution_endpoints_are_unavailable(): void
    {
        $this->get('/labs/unknown-lab')->assertNotFound();
        $this->postJson('/labs/repair-nginx/commands', ['command' => 'nginx -t'])->assertNotFound();
    }
}
