<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $views = sys_get_temp_dir().'/sop-atlas-test-views-'.getmypid();
        if (! is_dir($views)) {
            mkdir($views, 0700, true);
        }
        config(['view.compiled' => $views, 'logging.default' => 'null', 'atlas.labs_path' => sys_get_temp_dir().'/sop-atlas-tests-seed-'.getmypid().'/labs.json', 'atlas.library_path' => sys_get_temp_dir().'/sop-atlas-tests-seed-'.getmypid().'/library.json']);
    }
}
