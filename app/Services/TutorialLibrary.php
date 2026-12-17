<?php

namespace App\Services;

use Closure;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use JsonException;
use RuntimeException;

class TutorialLibrary
{
    private const LESSON_FIELDS = ['id', 'category_id', 'title', 'summary', 'duration', 'difficulty', 'tags', 'content', 'order', 'draft'];

    private const CATEGORY_FIELDS = ['id', 'name', 'color', 'icon', 'description', 'order', 'portal_style', 'portal_scale'];

    private const SETTINGS_DEFAULTS = [
        'name' => 'SOP Atlas',
        'tagline' => 'A LITTLE WORLD OF KNOWLEDGE',
        'intro_title' => 'Dunia kecil.',
        'intro_highlight' => 'Pengetahuan besar.',
        'intro_description' => 'Pilih sebuah buku. Mulai perjalananmu.',
        'atlas_background' => '#e9e4d8',
        'atlas_paper' => '#fff4d9',
        'atlas_cover' => '#734b3b',
        'atlas_accent' => '#bd533d',
        'atlas_particles' => true,
    ];

    public function lessons(): Collection
    {
        return $this->orderedLessons($this->readData());
    }

    public function categories(): Collection
    {
        return $this->categorySummaries($this->readData());
    }

    public function find(string $id): array
    {
        return $this->lessons()->firstWhere('id', $id) ?? abort(404);
    }

    public function editable(string $id): array
    {
        return $this->withRevision($this->find($id));
    }

    public function summaries(): Collection
    {
        return $this->lessonSummaries($this->readData());
    }

    public function snapshot(): array
    {
        $data = $this->readData();

        return [
            'categories' => $this->categorySummaries($data)->all(),
            'lessons' => $this->lessonSummaries($data)->all(),
            'settings' => $data['settings'],
        ];
    }

    public function configuration(): array
    {
        $data = $this->readData();

        return [
            'settings' => $this->recordWithRevision($data['settings'], array_keys(self::SETTINGS_DEFAULTS)),
            'categories' => $this->categorySummaries($data)->map(
                fn (array $category): array => $this->recordWithRevision($category, self::CATEGORY_FIELDS),
            )->all(),
        ];
    }

    public function updateSettings(array $attributes, string $revision): array
    {
        return $this->mutate(function (array &$data) use ($attributes, $revision): array {
            $fields = array_keys(self::SETTINGS_DEFAULTS);
            $this->assertRecordRevision($data['settings'], $revision, $fields, 'Identitas situs');
            $data['settings'] = $this->knownFields(array_replace($data['settings'], $attributes), $fields);

            return $this->recordWithRevision($data['settings'], $fields);
        });
    }

    public function createCategory(array $attributes): array
    {
        return $this->mutate(function (array &$data) use ($attributes): array {
            $base = Str::slug($attributes['name']) ?: 'bab';
            $id = $base;
            $suffix = 2;
            while (in_array($id, array_column($data['categories'], 'id'), true)) {
                $id = $base.'-'.$suffix++;
            }
            $attributes['id'] = $id;
            $attributes['order'] ??= (int) (collect($data['categories'])->max('order') ?? -1) + 1;
            $attributes['portal_style'] ??= 'book';
            $attributes['portal_scale'] ??= 1;
            $category = $this->knownFields($attributes, self::CATEGORY_FIELDS);
            $data['categories'][] = $category;

            return $this->recordWithRevision($category + ['count' => 0], self::CATEGORY_FIELDS);
        });
    }

    public function updateCategory(string $id, array $attributes, string $revision): array
    {
        return $this->mutate(function (array &$data) use ($id, $attributes, $revision): array {
            $index = $this->categoryIndex($id, $data);
            $this->assertRecordRevision($data['categories'][$index], $revision, self::CATEGORY_FIELDS, 'Bab');
            $attributes['id'] = $id;
            $attributes['order'] ??= $data['categories'][$index]['order'];
            $attributes['portal_style'] ??= $data['categories'][$index]['portal_style'];
            $attributes['portal_scale'] ??= $data['categories'][$index]['portal_scale'];
            $category = $this->knownFields($attributes, self::CATEGORY_FIELDS);
            $data['categories'][$index] = $category;
            $count = collect($data['lessons'])->where('category_id', $id)->count();

            return $this->recordWithRevision($category + ['count' => $count], self::CATEGORY_FIELDS);
        });
    }

    public function deleteCategory(string $id, string $revision): void
    {
        $this->mutate(function (array &$data) use ($id, $revision): void {
            $index = $this->categoryIndex($id, $data);
            $this->assertRecordRevision($data['categories'][$index], $revision, self::CATEGORY_FIELDS, 'Bab');
            if (collect($data['lessons'])->contains('category_id', $id)) {
                throw ValidationException::withMessages(['category' => 'Bab masih berisi catatan. Pindahkan catatannya ke bab lain sebelum menghapus.']);
            }
            array_splice($data['categories'], $index, 1);
        });
    }

    private function categoryIndex(string $id, array $data): int
    {
        foreach ($data['categories'] as $index => $category) {
            if ($category['id'] === $id) {
                return $index;
            }
        }

        abort(404, 'Bab tidak ditemukan.');
    }

    private function recordWithRevision(array $record, array $fields): array
    {
        $record['revision'] = $this->recordRevision($record, $fields);

        return $record;
    }

    private function recordRevision(array $record, array $fields): string
    {
        return hash('sha256', json_encode($this->knownFields($record, $fields), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    }

    private function assertRecordRevision(array $record, string $revision, array $fields, string $label): void
    {
        abort_unless(hash_equals($this->recordRevision($record, $fields), $revision), 409, $label.' telah diubah di sesi lain. Muat ulang sebelum menyimpan atau menghapus.');
    }

    public function create(array $attributes): array
    {
        return $this->mutate(function (array &$data) use ($attributes): array {
            $this->validateCategory($attributes['category_id'], $data);
            $attributes['id'] = (string) Str::uuid();
            $attributes['order'] ??= (int) (collect($data['lessons'])->max('order') ?? -1) + 1;
            $lesson = $this->knownFields($attributes, self::LESSON_FIELDS);
            $data['lessons'][] = $lesson;

            return $this->withRevision($lesson);
        });
    }

    public function update(string $id, array $attributes, string $revision): array
    {
        return $this->mutate(function (array &$data) use ($id, $attributes, $revision): array {
            $index = $this->lessonIndex($id, $data);
            $this->assertRevision($data['lessons'][$index], $revision);
            $this->validateCategory($attributes['category_id'], $data);
            $attributes['id'] = $id;
            $attributes['order'] ??= $data['lessons'][$index]['order'];
            $lesson = $this->knownFields($attributes, self::LESSON_FIELDS);
            $data['lessons'][$index] = $lesson;

            return $this->withRevision($lesson);
        });
    }

    public function delete(string $id, string $revision): void
    {
        $this->mutate(function (array &$data) use ($id, $revision): void {
            $index = $this->lessonIndex($id, $data);
            $this->assertRevision($data['lessons'][$index], $revision);
            array_splice($data['lessons'], $index, 1);
        });
    }

    public function render(string $content): string
    {
        return Str::markdown($content, ['html_input' => 'escape', 'allow_unsafe_links' => false]);
    }

    private function orderedLessons(array $data): Collection
    {
        return collect($data['lessons'])->sortBy('order')->values();
    }

    private function categorySummaries(array $data): Collection
    {
        $counts = collect($data['lessons'])->countBy('category_id');

        return collect($data['categories'])->sortBy('order')->map(function (array $category) use ($counts): array {
            $category['count'] = $counts->get($category['id'], 0);

            return $category;
        })->values();
    }

    private function lessonSummaries(array $data): Collection
    {
        return $this->orderedLessons($data)->map(fn (array $lesson): array => collect($lesson)->except('content')->all());
    }

    private function withRevision(array $lesson): array
    {
        $lesson['revision'] = $this->revision($lesson);

        return $lesson;
    }

    private function revision(array $lesson): string
    {
        return hash('sha256', json_encode($this->knownFields($lesson, self::LESSON_FIELDS), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    }

    private function assertRevision(array $lesson, string $revision): void
    {
        abort_unless(hash_equals($this->revision($lesson), $revision), 409, 'Materi telah diubah di sesi lain. Muat ulang materi sebelum menyimpan atau menghapus.');
    }

    private function lessonIndex(string $id, array $data): int
    {
        foreach ($data['lessons'] as $index => $lesson) {
            if ($lesson['id'] === $id) {
                return $index;
            }
        }

        abort(404, 'Materi tidak ditemukan.');
    }

    private function validateCategory(string $category, array $data): void
    {
        if (! in_array($category, array_column($data['categories'], 'id'), true)) {
            throw ValidationException::withMessages(['category_id' => 'Pilih kategori yang tersedia.']);
        }
    }

    private function knownFields(array $record, array $fields): array
    {
        $known = [];

        foreach ($fields as $field) {
            if (! array_key_exists($field, $record)) {
                throw new RuntimeException('Library record is incomplete.');
            }

            $known[$field] = $record[$field];
        }

        return $known;
    }

    private function libraryPath(): string
    {
        return (string) config('atlas.library_path', storage_path('app/atlas/library.json'));
    }

    private function readData(): array
    {
        $runtimePath = $this->libraryPath();
        clearstatcache(true, $runtimePath);
        $path = is_file($runtimePath) ? $runtimePath : resource_path('data/lessons.json');
        $contents = @file_get_contents($path);

        if ($contents === false) {
            throw new RuntimeException('The tutorial library could not be read.');
        }

        try {
            $data = json_decode($contents, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            throw new RuntimeException('The tutorial library contains invalid JSON.', 0, $exception);
        }

        if (! is_array($data) || ! isset($data['categories'], $data['lessons']) || ! is_array($data['categories']) || ! is_array($data['lessons'])) {
            throw new RuntimeException('The tutorial library has an invalid structure.');
        }

        foreach ($data['categories'] as $index => &$category) {
            if (! is_array($category)) {
                throw new RuntimeException('The tutorial library contains an invalid category.');
            }

            $category['order'] ??= $index;
            if (! array_key_exists('portal_style', $category)) {
                $category['portal_style'] = match ($category['icon'] ?? null) {
                    'server' => 'tower',
                    'database', 'library', 'layers' => 'archive',
                    'network' => 'crystal',
                    default => 'book',
                };
            }
            $category['portal_scale'] ??= 1;
            $category = $this->knownFields($category, self::CATEGORY_FIELDS);
        }
        unset($category);

        foreach ($data['lessons'] as &$lesson) {
            if (! is_array($lesson)) {
                throw new RuntimeException('The tutorial library contains an invalid lesson.');
            }

            $lesson = $this->knownFields($lesson, self::LESSON_FIELDS);
        }
        unset($lesson);

        if (isset($data['settings']) && ! is_array($data['settings'])) {
            throw new RuntimeException('The tutorial settings have an invalid structure.');
        }
        $settings = $this->knownFields(array_replace(self::SETTINGS_DEFAULTS, $data['settings'] ?? []), array_keys(self::SETTINGS_DEFAULTS));

        return ['categories' => array_values($data['categories']), 'lessons' => array_values($data['lessons']), 'settings' => $settings];
    }

    private function mutate(Closure $callback): mixed
    {
        $path = $this->libraryPath();
        $directory = dirname($path);

        if (! is_dir($directory) && ! @mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new RuntimeException('The tutorial storage directory could not be created.');
        }

        $lock = @fopen($path.'.lock', 'c+');

        if ($lock === false) {
            throw new RuntimeException('The tutorial storage lock could not be opened.');
        }

        $temporary = null;

        try {
            if (! flock($lock, LOCK_EX)) {
                throw new RuntimeException('The tutorial storage lock could not be acquired.');
            }

            $data = $this->readData();
            $result = $callback($data);
            $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
            $temporary = @tempnam($directory, '.atlas-');

            if ($temporary === false || dirname($temporary) !== realpath($directory)) {
                throw new RuntimeException('A temporary tutorial file could not be created.');
            }

            if (@file_put_contents($temporary, $json) !== strlen($json) || ! @chmod($temporary, 0660) || ! @rename($temporary, $path)) {
                throw new RuntimeException('The tutorial library could not be saved.');
            }

            $temporary = null;

            return $result;
        } catch (JsonException $exception) {
            throw new RuntimeException('The tutorial library could not be encoded.', 0, $exception);
        } finally {
            if (is_string($temporary) && is_file($temporary)) {
                @unlink($temporary);
            }

            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    public function terms(): array
    {
        return [
            ['term' => 'Tappingbox', 'category' => 'Perangkat', 'definition' => 'Perangkat pencatat transaksi yang menghubungkan aplikasi kasir dengan layanan pengumpulan data.'],
            ['term' => 'Nginx', 'category' => 'Server', 'definition' => 'Web server yang menerima permintaan HTTP dan dapat meneruskannya ke aplikasi PHP.'],
            ['term' => 'API', 'category' => 'Integrasi', 'definition' => 'Antarmuka yang memungkinkan dua aplikasi bertukar data melalui aturan dan format yang disepakati.'],
            ['term' => 'Port', 'category' => 'Jaringan', 'definition' => 'Nomor untuk mengenali layanan pada perangkat. Contohnya, HTTP biasanya menggunakan port 80.'],
            ['term' => 'Routing', 'category' => 'Jaringan', 'definition' => 'Proses menentukan jalur yang dilalui paket data menuju jaringan tujuan.'],
            ['term' => 'OpenVPN', 'category' => 'Jaringan', 'definition' => 'Perangkat lunak untuk membangun koneksi jaringan privat terenkripsi melalui internet.'],
            ['term' => 'Query', 'category' => 'Database', 'definition' => 'Perintah untuk membaca atau mengubah data pada database, biasanya ditulis menggunakan SQL.'],
            ['term' => 'MySQL', 'category' => 'Database', 'definition' => 'Sistem database relasional yang menyimpan data di dalam tabel dan mendukung bahasa SQL.'],
            ['term' => 'SSH', 'category' => 'Server', 'definition' => 'Protokol untuk mengakses terminal perangkat lain melalui koneksi yang terenkripsi.'],
            ['term' => 'Cron', 'category' => 'Server', 'definition' => 'Penjadwal tugas di Linux yang menjalankan perintah pada waktu atau interval tertentu.'],
            ['term' => 'SyncDataApi', 'category' => 'Integrasi', 'definition' => 'Komponen sinkronisasi data dalam alur operasional Tappingbox yang dibahas pada materi migrasi.'],
            ['term' => 'PostTransaction', 'category' => 'Integrasi', 'definition' => 'Komponen pengiriman transaksi yang digunakan dalam materi pembaruan alur integrasi Tappingbox.'],
        ];
    }
}
