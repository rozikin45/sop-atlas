<?php

namespace Tests\Feature;

use App\Services\TutorialLibrary;
use Tests\TestCase;

class SubatlasTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['atlas.library_path' => sys_get_temp_dir().'/atlas-subatlas-seed-not-written.json']);
    }

    public function test_chapter_map_uses_shared_public_summaries_and_reader(): void
    {
        $chapter = app(TutorialLibrary::class)->categories()->first();

        $this->get('/subatlas/'.$chapter['id'])
            ->assertOk()
            ->assertViewHas('page', 'subatlas')
            ->assertViewHas('boot', fn ($boot) => $boot['activeChapter'] === $chapter['id']
                && count($boot['lessons']) === 11
                && ! array_key_exists('content', $boot['lessons'][0]))
            ->assertSee('id="subatlas-nodes"', false)
            ->assertSee('id="subatlas-query"', false)
            ->assertSee('id="lesson-dialog"', false)
            ->assertDontSee('id="world-container"', false);
    }

    public function test_unknown_chapter_does_not_render_a_map(): void
    {
        $this->get('/subatlas/unknown-chapter')->assertNotFound();
    }
}
