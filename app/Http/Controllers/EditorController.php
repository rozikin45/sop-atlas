<?php

namespace App\Http\Controllers;

use App\Services\TutorialLibrary;
use Closure;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class EditorController extends Controller
{
    public function __construct(private TutorialLibrary $library) {}

    public function login(Request $request): JsonResponse
    {
        $hash = config('atlas.editor_password_hash');

        if (! is_string($hash) || (password_get_info($hash)['algoName'] ?? 'unknown') === 'unknown') {
            return $this->json(['message' => 'Kata sandi developer belum dikonfigurasi oleh pengelola server.'], 503);
        }

        $key = 'atlas-editor-login:'.hash('sha256', (string) $request->ip());

        if (RateLimiter::tooManyAttempts($key, 5)) {
            $seconds = RateLimiter::availableIn($key);

            return $this->json(['message' => 'Terlalu banyak percobaan. Coba lagi dalam '.$seconds.' detik.'], 429)
                ->header('Retry-After', (string) $seconds);
        }

        $data = $request->validate(['password' => ['required', 'string', 'max:4096']]);

        if (! password_verify($data['password'], $hash)) {
            RateLimiter::hit($key, 60);

            return $this->json(['message' => 'Kata sandi developer tidak sesuai.'], 401);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate();
        $request->session()->forget('atlas.editor');
        $request->session()->put('atlas.developer', true);
        $request->session()->regenerateToken();

        return $this->json(['authenticated' => true, 'csrf' => csrf_token()]);
    }

    public function logout(Request $request): JsonResponse
    {
        $this->authenticate($request);
        $request->session()->forget(['atlas.developer', 'atlas.editor']);
        $request->session()->regenerateToken();

        return $this->json(['authenticated' => false, 'csrf' => csrf_token()]);
    }

    public function show(Request $request, string $lesson): JsonResponse
    {
        $this->authenticate($request);

        return $this->libraryResponse(fn (): JsonResponse => $this->json($this->library->editable($lesson)));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authenticate($request);

        return $this->libraryResponse(function () use ($request): JsonResponse {
            $lesson = $this->library->create($this->validatedLesson($request));

            return $this->json(['lesson' => $lesson, 'data' => $this->library->snapshot()], 201);
        });
    }

    public function update(Request $request, string $lesson): JsonResponse
    {
        $this->authenticate($request);

        return $this->libraryResponse(function () use ($request, $lesson): JsonResponse {
            $attributes = $this->validatedLesson($request);
            $revision = $this->validatedRevision($request);
            $entry = $this->library->update($lesson, $attributes, $revision);

            return $this->json(['lesson' => $entry, 'data' => $this->library->snapshot()]);
        });
    }

    public function destroy(Request $request, string $lesson): JsonResponse
    {
        $this->authenticate($request);

        return $this->libraryResponse(function () use ($request, $lesson): JsonResponse {
            $this->library->delete($lesson, $this->validatedRevision($request));

            return $this->json(['deleted' => $lesson, 'data' => $this->library->snapshot()]);
        });
    }

    public function configuration(Request $request): JsonResponse
    {
        $this->authenticate($request);

        return $this->libraryResponse(fn (): JsonResponse => $this->json($this->library->configuration()));
    }

    public function settings(Request $request): JsonResponse
    {
        $this->authenticate($request);
        $attributes = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'tagline' => ['required', 'string', 'max:160'],
            'intro_title' => ['required', 'string', 'max:120'],
            'intro_highlight' => ['required', 'string', 'max:120'],
            'intro_description' => ['required', 'string', 'max:300'],
            'atlas_background' => ['sometimes', 'required', 'string', 'regex:/^#[a-fA-F0-9]{6}$/'],
            'atlas_paper' => ['sometimes', 'required', 'string', 'regex:/^#[a-fA-F0-9]{6}$/'],
            'atlas_cover' => ['sometimes', 'required', 'string', 'regex:/^#[a-fA-F0-9]{6}$/'],
            'atlas_accent' => ['sometimes', 'required', 'string', 'regex:/^#[a-fA-F0-9]{6}$/'],
            'atlas_particles' => ['sometimes', 'required', 'boolean'],
        ]);
        foreach (['atlas_background', 'atlas_paper', 'atlas_cover', 'atlas_accent'] as $color) {
            if (isset($attributes[$color])) {
                $attributes[$color] = strtolower($attributes[$color]);
            }
        }
        if (array_key_exists('atlas_particles', $attributes)) {
            $attributes['atlas_particles'] = (bool) $attributes['atlas_particles'];
        }
        $revision = $this->validatedRevision($request);

        return $this->libraryResponse(function () use ($attributes, $revision): JsonResponse {
            $settings = $this->library->updateSettings($attributes, $revision);

            return $this->json(['settings' => $settings, 'data' => $this->library->snapshot()]);
        });
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $this->authenticate($request);
        $attributes = $this->validatedCategory($request);

        return $this->libraryResponse(function () use ($attributes): JsonResponse {
            $category = $this->library->createCategory($attributes);

            return $this->json(['category' => $category, 'data' => $this->library->snapshot()], 201);
        });
    }

    public function updateCategory(Request $request, string $category): JsonResponse
    {
        $this->authenticate($request);
        $attributes = $this->validatedCategory($request);
        $revision = $this->validatedRevision($request);

        return $this->libraryResponse(function () use ($attributes, $revision, $category): JsonResponse {
            $entry = $this->library->updateCategory($category, $attributes, $revision);

            return $this->json(['category' => $entry, 'data' => $this->library->snapshot()]);
        });
    }

    public function destroyCategory(Request $request, string $category): JsonResponse
    {
        $this->authenticate($request);
        $revision = $this->validatedRevision($request);

        return $this->libraryResponse(function () use ($category, $revision): JsonResponse {
            $this->library->deleteCategory($category, $revision);

            return $this->json(['deleted' => $category, 'data' => $this->library->snapshot()]);
        });
    }

    private function validatedCategory(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:500'],
            'color' => ['required', 'string', 'regex:/^#[a-fA-F0-9]{6}$/'],
            'icon' => ['required', Rule::in(['box', 'server', 'database', 'network', 'code', 'wrench', 'book-open', 'library', 'layers', 'map', 'globe', 'cpu', 'shield', 'terminal', 'lightbulb', 'graduation-cap'])],
            'order' => ['sometimes', 'integer', 'between:0,1000000'],
            'portal_style' => ['sometimes', 'required', Rule::in(['book', 'tower', 'crystal', 'archive'])],
            'portal_scale' => ['sometimes', 'required', 'numeric', 'between:0.8,1.2'],
        ]);
        if (isset($data['portal_scale'])) {
            $data['portal_scale'] = (float) $data['portal_scale'];
        }
        $data['color'] = strtolower($data['color']);
        if (isset($data['order'])) {
            $data['order'] = (int) $data['order'];
        }

        return $data;
    }

    public function preview(Request $request): JsonResponse
    {
        $this->authenticate($request);
        $data = $request->validate(['content' => ['present', 'nullable', 'string', 'max:500000']]);

        return $this->libraryResponse(fn (): JsonResponse => $this->json(['html' => $this->library->render($data['content'] ?? '')]));
    }

    private function authenticate(Request $request): void
    {
        if ($request->session()->get('atlas.developer') !== true && $request->session()->get('atlas.editor') !== true) {
            throw new HttpResponseException($this->json(['message' => 'Masuk sebagai developer terlebih dahulu.'], 401));
        }
    }

    private function validatedLesson(Request $request): array
    {
        $data = $request->validate([
            'category_id' => ['required', 'string', Rule::in($this->library->categories()->pluck('id')->all())],
            'title' => ['required', 'string', 'max:160'],
            'summary' => ['required', 'string', 'max:500'],
            'duration' => ['required', 'integer', 'between:1,240'],
            'difficulty' => ['required', Rule::in(['pemula', 'menengah', 'lanjutan', 'umum', 'dasar'])],
            'tags' => ['present', 'array', 'max:10'],
            'tags.*' => ['required', 'string', 'max:40'],
            'content' => ['required', 'string', 'max:500000'],
            'order' => ['sometimes', 'integer', 'between:0,1000000'],
            'draft' => ['required', 'boolean'],
        ]);
        $data['duration'] = (int) $data['duration'];
        $data['draft'] = (bool) $data['draft'];
        $data['tags'] = array_values($data['tags']);

        if (isset($data['order'])) {
            $data['order'] = (int) $data['order'];
        }

        return $data;
    }

    private function validatedRevision(Request $request): string
    {
        return $request->validate(['revision' => ['required', 'string', 'size:64', 'regex:/^[a-f0-9]{64}$/']])['revision'];
    }

    private function libraryResponse(Closure $callback): JsonResponse
    {
        try {
            return $callback();
        } catch (HttpExceptionInterface $exception) {
            return $this->json(['message' => $exception->getMessage() ?: 'Materi tidak ditemukan.'], $exception->getStatusCode());
        } catch (RuntimeException $exception) {
            try {
                report($exception);
            } catch (Throwable) {
                // A full or unwritable log must not hide the storage error response.
            }

            return $this->json(['message' => 'Materi belum dapat diproses. Periksa izin penyimpanan server dan coba lagi.'], 500);
        }
    }

    private function json(array $data, int $status = 200): JsonResponse
    {
        return response()->json($data, $status)->header('Cache-Control', 'no-store, private');
    }
}
