<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use RuntimeException;
use Throwable;

class EditorPassword extends Command
{
    protected $signature = 'atlas:developer-password {--generate : Buat kata sandi acak dan tampilkan satu kali}';

    protected $aliases = ['atlas:editor-password'];

    protected $description = 'Atur kata sandi developer dashboard dan simpan hanya hash-nya ke .env';

    public function handle(): int
    {
        $generated = (bool) $this->option('generate');

        if (! $generated && ! $this->input->isInteractive()) {
            $this->error('Jalankan secara interaktif atau gunakan --generate.');

            return self::FAILURE;
        }

        try {
            $password = $generated
                ? rtrim(strtr(base64_encode(random_bytes(24)), '+/', '-_'), '=')
                : $this->secret('Kata sandi developer baru (12–72 karakter)', false);

            if (! is_string($password) || strlen($password) < 12 || strlen($password) > 72) {
                $this->error('Kata sandi harus berisi 12–72 karakter.');

                return self::FAILURE;
            }

            if (! $generated && $password !== $this->secret('Ulangi kata sandi developer', false)) {
                $this->error('Konfirmasi kata sandi tidak cocok. Tidak ada perubahan.');

                return self::FAILURE;
            }

            $this->saveHash(password_hash($password, PASSWORD_BCRYPT));
        } catch (Throwable) {
            $this->error('Kata sandi belum dapat disimpan. Periksa izin file .env dan direktori aplikasi.');

            return self::FAILURE;
        }

        $this->info('Kata sandi developer berhasil diperbarui.');

        if ($this->laravel->configurationIsCached()) {
            $this->warn('Jalankan php artisan config:clear agar kata sandi baru langsung digunakan.');
        }

        if ($generated) {
            $this->line('Kata sandi (simpan sekarang, ditampilkan satu kali): '.$password);
        }

        return self::SUCCESS;
    }

    private function saveHash(string $hash): void
    {
        $path = $this->laravel->environmentFilePath();
        $lock = @fopen($path.'.atlas.lock', 'c+');

        if ($lock === false) {
            throw new RuntimeException('Could not open the environment lock.');
        }

        $temporary = null;

        try {
            if (! flock($lock, LOCK_EX)) {
                throw new RuntimeException('Could not acquire the environment lock.');
            }

            $contents = @file_get_contents($path);

            if ($contents === false) {
                throw new RuntimeException('Could not read the environment file.');
            }

            $line = "ATLAS_EDITOR_PASSWORD_HASH='".$hash."'";
            $pattern = '/^[ \t]*ATLAS_EDITOR_PASSWORD_HASH[ \t]*=.*$/m';
            $updated = preg_match($pattern, $contents)
                ? preg_replace_callback($pattern, fn (): string => $line, $contents)
                : rtrim($contents, "\r\n")."\n".$line."\n";
            $temporary = @tempnam(dirname($path), '.atlas-env-');
            $permissions = @fileperms($path);
            $owner = @fileowner($path);
            $group = @filegroup($path);

            if ($temporary === false || $permissions === false || $owner === false || $group === false
                || @file_put_contents($temporary, $updated) !== strlen($updated)
                || (fileowner($temporary) !== $owner && ! @chown($temporary, $owner))
                || (filegroup($temporary) !== $group && ! @chgrp($temporary, $group))
                || ! @chmod($temporary, $permissions & 0777) || ! @rename($temporary, $path)) {
                throw new RuntimeException('Could not update the environment file.');
            }

            $temporary = null;
        } finally {
            if (is_string($temporary) && is_file($temporary)) {
                @unlink($temporary);
            }

            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}
