<?php

namespace Tests\Feature;

use App\Services\TutorialLibrary;
use Tests\TestCase;

class AtlasTest extends TestCase
{
    public function test_dashboard_contains_the_library_without_exposing_raw_content(): void
    {
        $this->get('/')->assertOk()->assertViewHas('boot', function ($boot) {
            return count($boot['categories']) === 6
                && count($boot['lessons']) === 11
                && ! array_key_exists('content', $boot['lessons'][0]);
        });
    }

    public function test_explorer_and_library_are_distinct_pages_with_shared_navigation(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertViewHas('page', 'explore')
            ->assertViewHas('boot', fn ($boot) => $boot['page'] === 'explore'
                && $boot['urls'] === ['atlas' => '/', 'library' => '/library', 'labs' => '/labs'])
            ->assertSee('id="world-container"', false)
            ->assertDontSee('id="lesson-grid"', false)
            ->assertDontSee('id="library"', false);

        $this->get('/library')
            ->assertOk()
            ->assertViewHas('page', 'library')
            ->assertViewHas('boot', fn ($boot) => $boot['page'] === 'library'
                && $boot['urls'] === ['atlas' => '/', 'library' => '/library', 'labs' => '/labs']
                && count($boot['categories']) === 6
                && count($boot['lessons']) === 11
                && ! array_key_exists('content', $boot['lessons'][0]))
            ->assertSee('id="lesson-grid"', false)
            ->assertDontSee('id="world-container"', false);
    }

    public function test_developer_session_and_site_settings_are_shared_between_pages(): void
    {
        foreach (['/', '/library'] as $url) {
            $this->withSession(['atlas.developer' => true])->get($url)
                ->assertOk()
                ->assertViewHas('boot', fn ($boot) => $boot['developer'] === true
                    && $boot['settings']['name'] === 'SOP Atlas'
                    && ! array_key_exists('completed', $boot)
                    && ! array_key_exists('bookmarks', $boot));
        }
    }

    public function test_lesson_is_rendered_and_unknown_ids_are_rejected(): void
    {
        $id = app(TutorialLibrary::class)->lessons()->first()['id'];
        $this->getJson('/lessons/'.$id)->assertOk()->assertJsonStructure(['id', 'title', 'html'])->assertJsonMissingPath('content');
        $this->getJson('/lessons/missing')->assertNotFound();
        $this->postJson('/progress/missing', ['completed' => true])->assertNotFound();
    }

    public function test_progress_and_bookmark_endpoints_are_removed(): void
    {
        $id = app(TutorialLibrary::class)->lessons()->first()['id'];
        $this->postJson('/progress/'.$id, ['completed' => true])->assertNotFound();
        $this->postJson('/bookmarks/'.$id, ['bookmarked' => true])->assertNotFound();
    }

    public function test_tutorial_markdown_cannot_inject_executable_html(): void
    {
        $html = app(TutorialLibrary::class)->render('<script>alert(1)</script>'."\n\n".'[link](javascript:alert%281%29)');
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringNotContainsString('href="javascript:', $html);
    }
}
