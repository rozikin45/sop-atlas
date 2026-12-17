<?php

return [
    'editor_password_hash' => env('ATLAS_EDITOR_PASSWORD_HASH'),
    'labs_path' => env('ATLAS_LABS_PATH', storage_path('app/atlas/labs.json')),
    'library_path' => env('ATLAS_LIBRARY_PATH', storage_path('app/atlas/library.json')),
];
