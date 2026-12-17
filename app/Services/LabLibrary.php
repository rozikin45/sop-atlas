<?php

namespace App\Services;

use Closure;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use JsonException;
use RuntimeException;

/** Declarative browser simulations only. This service never executes commands. */
class LabLibrary
{
    private const FIELDS = ['id', 'title', 'summary', 'category_id', 'lesson_id', 'difficulty', 'duration', 'published', 'initial_message', 'success_message', 'conditions', 'goals', 'commands', 'success_when'];

    private const SUMMARY_FIELDS = ['id', 'title', 'summary', 'category_id', 'lesson_id', 'difficulty', 'duration', 'published'];

    private const MAX_BYTES = 8388608;

    public function summaries(): array
    {
        return array_values(array_map(function (array $lab): array {
            return array_intersect_key($lab, array_flip(self::SUMMARY_FIELDS)) + ['url' => '/labs/'.rawurlencode($lab['id'])];
        }, array_filter($this->readData()['labs'], fn (array $lab): bool => $lab['published'])));
    }

    public function managed(): array
    {
        return array_map(fn (array $lab): array => $this->withRevision($lab), $this->readData()['labs']);
    }

    public function find(string $id, bool $includeDraft = false): array
    {
        foreach ($this->readData()['labs'] as $lab) {
            if ($lab['id'] === $id && ($includeDraft || $lab['published'])) {
                return $lab;
            }
        }
        abort(404, 'Lab tidak ditemukan.');
    }

    public function editable(string $id): array
    {
        return $this->withRevision($this->find($id, true));
    }

    public function create(array $attributes): array
    {
        $attributes = $this->validate($attributes);

        return $this->mutate(function (array &$data) use ($attributes): array {
            if (count($data['labs']) >= 500) {
                throw ValidationException::withMessages(['title' => 'Katalog telah mencapai batas 500 lab.']);
            }
            $base = rtrim(substr(Str::slug($attributes['title']), 0, 80), '-') ?: 'latihan';
            $id = $base;
            $suffix = 2;
            while (in_array($id, array_column($data['labs'], 'id'), true)) {
                $id = $base.'-'.$suffix++;
            }
            $lab = ['id' => $id, ...$attributes];
            $data['labs'][] = $lab;

            return $this->withRevision($lab);
        });
    }

    public function update(string $id, array $attributes, string $revision): array
    {
        $attributes = $this->validate($attributes);

        return $this->mutate(function (array &$data) use ($id, $attributes, $revision): array {
            $index = $this->index($id, $data);
            $this->assertRevision($data['labs'][$index], $revision);
            $lab = ['id' => $id, ...$attributes];
            $data['labs'][$index] = $lab;

            return $this->withRevision($lab);
        });
    }

    public function delete(string $id, string $revision): void
    {
        $this->mutate(function (array &$data) use ($id, $revision): void {
            $index = $this->index($id, $data);
            $this->assertRevision($data['labs'][$index], $revision);
            array_splice($data['labs'], $index, 1);
        });
    }

    public function validate(array $attributes, bool $associations = true): array
    {
        $slug = ['required', 'string', 'max:50', 'regex:/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/', Rule::notIn(['constructor', 'prototype', '__proto__'])];
        $checkRules = [
            'title' => ['required', 'string', 'max:160'],
            'summary' => ['required', 'string', 'max:500'],
            'category_id' => ['required', 'string', 'max:100'],
            'lesson_id' => ['present', 'nullable', 'string', 'max:100'],
            'difficulty' => ['required', Rule::in(['pemula', 'menengah', 'lanjutan'])],
            'duration' => ['required', 'integer', 'between:1,240'],
            'published' => ['required', 'boolean'],
            'initial_message' => ['required', 'string', 'max:2000'],
            'success_message' => ['required', 'string', 'max:1000'],
            'conditions' => ['present', 'array', 'list', 'max:20'],
            'conditions.*' => ['required', 'array:id,label,initial'],
            'conditions.*.id' => $slug,
            'conditions.*.label' => ['required', 'string', 'max:100'],
            'conditions.*.initial' => ['required', 'boolean'],
            'goals' => ['required', 'array', 'list', 'min:1', 'max:20'],
            'goals.*' => ['required', 'array:id,title,description,hint,command'],
            'goals.*.id' => $slug,
            'goals.*.title' => ['required', 'string', 'max:120'],
            'goals.*.description' => ['present', 'nullable', 'string', 'max:300'],
            'goals.*.hint' => ['present', 'nullable', 'string', 'max:500'],
            'goals.*.command' => ['present', 'nullable', 'string', 'max:180'],
            'commands' => ['required', 'array', 'list', 'min:1', 'max:100'],
            'commands.*' => ['required', 'array:inputs,output,kind,when,effects,completes,invalidates'],
            'commands.*.inputs' => ['required', 'array', 'list', 'min:1', 'max:20'],
            'commands.*.inputs.*' => ['required', 'string', 'max:180'],
            'commands.*.output' => ['present', 'nullable', 'string', 'max:5000'],
            'commands.*.kind' => ['required', Rule::in(['info', 'success', 'error'])],
            'commands.*.completes' => ['present', 'array', 'list', 'max:20'],
            'commands.*.completes.*' => $slug,
            'commands.*.invalidates' => ['present', 'array', 'list', 'max:20'],
            'commands.*.invalidates.*' => $slug,
            'success_when' => ['present', 'array', 'list', 'max:20'],
        ];
        foreach (['commands.*.when', 'commands.*.effects', 'success_when'] as $key) {
            $checkRules[$key] = ['present', 'array', 'list', 'max:20'];
            $checkRules[$key.'.*'] = ['required', 'array:condition_id,value'];
            $checkRules[$key.'.*.condition_id'] = $slug;
            $checkRules[$key.'.*.value'] = ['required', 'boolean'];
        }
        if ($associations) {
            $library = app(TutorialLibrary::class);
            $checkRules['category_id'][] = Rule::in($library->categories()->pluck('id')->all());
            $checkRules['lesson_id'][] = Rule::in($library->lessons()->pluck('id')->all());
        }
        $lab = Validator::make($attributes, $checkRules)->validate();
        $lab = array_intersect_key($lab, array_flip(array_diff(self::FIELDS, ['id'])));
        foreach (['title', 'summary', 'initial_message', 'success_message'] as $key) {
            $lab[$key] = trim($lab[$key]);
            if ($lab[$key] === '') {
                throw ValidationException::withMessages([$key => 'Kolom ini wajib diisi.']);
            }
        }
        $lab['duration'] = (int) $lab['duration'];
        $lab['published'] = (bool) $lab['published'];
        $conditionIds = array_column($lab['conditions'], 'id');
        $goalIds = array_column($lab['goals'], 'id');
        $this->uniqueIds($conditionIds, 'conditions');
        $this->uniqueIds($goalIds, 'goals');
        foreach ($lab['conditions'] as &$condition) {
            $condition['initial'] = (bool) $condition['initial'];
        }
        unset($condition);
        foreach ($lab['goals'] as $index => &$goal) {
            foreach (['description', 'hint', 'command'] as $key) {
                $goal[$key] ??= '';
            }
            if ($goal['command'] !== '') {
                $goal['command'] = $this->command($goal['command'], 'goals.'.$index.'.command');
            }
        }
        unset($goal);
        $knownInputs = [];
        foreach ($lab['commands'] as $index => &$command) {
            $command['output'] ??= '';
            $command['inputs'] = array_values(array_unique(array_map(fn (string $input): string => $this->command($input, 'commands.'.$index.'.inputs'), $command['inputs'])));
            foreach (['when', 'effects'] as $field) {
                $command[$field] = $this->checks($command[$field], $conditionIds, 'commands.'.$index.'.'.$field);
            }
            foreach (['completes', 'invalidates'] as $field) {
                foreach ($command[$field] as $goalId) {
                    if (! in_array($goalId, $goalIds, true)) {
                        throw ValidationException::withMessages(['commands.'.$index.'.'.$field => 'Pilih tujuan yang tersedia pada lab ini.']);
                    }
                }
                $command[$field] = array_values(array_unique($command[$field]));
            }
            if (array_intersect($command['completes'], $command['invalidates'])) {
                throw ValidationException::withMessages(['commands.'.$index => 'Satu perintah tidak dapat menyelesaikan dan membatalkan tujuan yang sama.']);
            }
            foreach ($command['inputs'] as $input) {
                foreach ($knownInputs[$input] ?? [] as $prior) {
                    $exclusive = false;
                    foreach ($command['when'] as $check) {
                        foreach ($prior as $other) {
                            if ($check['condition_id'] === $other['condition_id'] && $check['value'] !== $other['value']) {
                                $exclusive = true;
                            }
                        }
                    }
                    if (! $exclusive) {
                        throw ValidationException::withMessages(['commands.'.$index.'.inputs' => 'Perintah berulang memerlukan syarat kondisi yang saling berlawanan agar respons tidak bertabrakan.']);
                    }
                }
                $knownInputs[$input][] = $command['when'];
            }
        }
        unset($command);
        foreach ($lab['goals'] as $index => $goal) {
            if ($goal['command'] !== '' && ! isset($knownInputs[$goal['command']]) && ! in_array($goal['command'], ['help', 'clear'], true)) {
                throw ValidationException::withMessages(['goals.'.$index.'.command' => 'Perintah petunjuk harus terdaftar dalam respons perintah.']);
            }
            if (! collect($lab['commands'])->contains(fn (array $command): bool => in_array($goal['id'], $command['completes'], true))) {
                throw ValidationException::withMessages(['goals.'.$index.'.id' => 'Setiap tujuan perlu diselesaikan oleh setidaknya satu perintah.']);
            }
        }
        $lab['success_when'] = $this->checks($lab['success_when'], $conditionIds, 'success_when');

        return $lab;
    }

    private function uniqueIds(array $ids, string $field): void
    {
        if (count($ids) !== count(array_unique($ids))) {
            throw ValidationException::withMessages([$field => 'ID harus unik dalam daftar ini.']);
        }
    }

    private function checks(array $checks, array $conditionIds, string $field): array
    {
        $this->uniqueIds(array_column($checks, 'condition_id'), $field);
        foreach ($checks as &$check) {
            if (! in_array($check['condition_id'], $conditionIds, true)) {
                throw ValidationException::withMessages([$field => 'Pilih kondisi yang tersedia pada lab ini.']);
            }
            $check['value'] = (bool) $check['value'];
        }
        unset($check);

        return $checks;
    }

    private function command(string $input, string $field): string
    {
        if (preg_match('/[;&|<>`$\\\\\r\n\x00-\x08\x0B\x0C\x0E-\x1F]/', $input)) {
            throw ValidationException::withMessages([$field => 'Gunakan satu perintah sederhana tanpa operator shell.']);
        }
        $normalized = trim(preg_replace('/[\s\x{FEFF}]+/u', ' ', $input));
        if (str_starts_with($normalized, 'sudo ')) {
            $normalized = substr($normalized, 5);
        }
        if ($normalized === '' || str_starts_with($normalized, 'sudo ')) {
            throw ValidationException::withMessages([$field => 'Perintah tidak valid.']);
        }
        if (str_starts_with($field, 'commands.') && in_array($normalized, ['help', 'clear'], true)) {
            throw ValidationException::withMessages([$field => 'help dan clear disediakan otomatis oleh terminal.']);
        }

        return $normalized;
    }

    private function index(string $id, array $data): int
    {
        foreach ($data['labs'] as $index => $lab) {
            if ($lab['id'] === $id) {
                return $index;
            }
        }
        abort(404, 'Lab tidak ditemukan.');
    }

    private function withRevision(array $lab): array
    {
        return $lab + ['revision' => $this->revision($lab)];
    }

    private function revision(array $lab): string
    {
        $record = [];
        foreach (self::FIELDS as $field) {
            $record[$field] = $lab[$field];
        }

        return hash('sha256', json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    }

    private function assertRevision(array $lab, string $revision): void
    {
        abort_unless(hash_equals($this->revision($lab), $revision), 409, 'Lab telah diubah di sesi lain. Muat ulang sebelum menyimpan atau menghapus.');
    }

    private function path(): string
    {
        return (string) config('atlas.labs_path', storage_path('app/atlas/labs.json'));
    }

    private function readData(): array
    {
        $runtime = $this->path();
        clearstatcache(true, $runtime);
        $path = is_file($runtime) ? $runtime : resource_path('data/labs.json');
        $size = @filesize($path);
        if ($size === false || $size > self::MAX_BYTES) {
            throw new RuntimeException('The lab library size is invalid.');
        }
        $contents = @file_get_contents($path);
        if ($contents === false) {
            throw new RuntimeException('The lab library could not be read.');
        }
        try {
            $data = json_decode($contents, true, 64, JSON_THROW_ON_ERROR);
            if (! is_array($data) || ! isset($data['labs']) || ! is_array($data['labs']) || ! array_is_list($data['labs']) || count($data['labs']) > 500) {
                throw new RuntimeException('The lab library has an invalid structure.');
            }
            $ids = [];
            foreach ($data['labs'] as &$lab) {
                if (! is_array($lab) || ! isset($lab['id']) || ! is_string($lab['id']) || ! preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $lab['id']) || strlen($lab['id']) > 100 || in_array($lab['id'], $ids, true)) {
                    throw new RuntimeException('The lab library contains an invalid ID.');
                }
                $ids[] = $lab['id'];
                $lab = ['id' => $lab['id'], ...$this->validate($lab, false)];
            }
            unset($lab);

            return ['labs' => $data['labs']];
        } catch (JsonException|ValidationException $exception) {
            throw new RuntimeException('The lab library contains invalid data.', 0, $exception);
        }
    }

    private function mutate(Closure $callback): mixed
    {
        $path = $this->path();
        $directory = dirname($path);
        if (! is_dir($directory) && ! @mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new RuntimeException('The lab storage directory could not be created.');
        }
        $lock = @fopen($path.'.lock', 'c+');
        if ($lock === false) {
            throw new RuntimeException('The lab storage lock could not be opened.');
        }
        $temporary = null;
        try {
            if (! flock($lock, LOCK_EX)) {
                throw new RuntimeException('The lab storage lock could not be acquired.');
            }
            $data = $this->readData();
            $result = $callback($data);
            $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
            if (strlen($json) > self::MAX_BYTES) {
                throw ValidationException::withMessages(['commands' => 'Katalog terlalu besar. Kurangi ukuran respons perintah.']);
            }
            $temporary = @tempnam($directory, '.atlas-labs-');
            if ($temporary === false || dirname($temporary) !== realpath($directory)) {
                throw new RuntimeException('A temporary lab file could not be created.');
            }
            if (@file_put_contents($temporary, $json) !== strlen($json) || ! @chmod($temporary, 0660) || ! @rename($temporary, $path)) {
                throw new RuntimeException('The lab library could not be saved.');
            }
            $temporary = null;

            return $result;
        } catch (JsonException $exception) {
            throw new RuntimeException('The lab library could not be encoded.', 0, $exception);
        } finally {
            if (is_string($temporary) && is_file($temporary)) {
                @unlink($temporary);
            }
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}
