<?php

namespace App\Http\Controllers;

use App\Services\LabLibrary;
use Closure;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class LabController extends Controller
{
    public function __construct(private LabLibrary $library) {}

    public function index(Request $request): JsonResponse
    {
        $this->authenticate($request);

        return $this->respond(fn (): JsonResponse => $this->json(['labs' => $this->library->managed()]));
    }

    public function show(Request $request, string $lab): JsonResponse
    {
        $this->authenticate($request);

        return $this->respond(fn (): JsonResponse => $this->json($this->library->editable($lab)));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authenticate($request);

        return $this->respond(function () use ($request): JsonResponse {
            $lab = $this->library->create($request->all());

            return $this->json(['lab' => $lab, 'labs' => $this->library->summaries()], 201);
        });
    }

    public function update(Request $request, string $lab): JsonResponse
    {
        $this->authenticate($request);
        $revision = $this->revision($request);

        return $this->respond(function () use ($request, $lab, $revision): JsonResponse {
            $entry = $this->library->update($lab, $request->all(), $revision);

            return $this->json(['lab' => $entry, 'labs' => $this->library->summaries()]);
        });
    }

    public function destroy(Request $request, string $lab): JsonResponse
    {
        $this->authenticate($request);
        $revision = $this->revision($request);

        return $this->respond(function () use ($lab, $revision): JsonResponse {
            $this->library->delete($lab, $revision);

            return $this->json(['deleted' => $lab, 'labs' => $this->library->summaries()]);
        });
    }

    public function preview(Request $request): JsonResponse
    {
        $this->authenticate($request);

        return $this->respond(fn (): JsonResponse => $this->json(['lab' => ['id' => 'preview', ...$this->library->validate($request->all())]]));
    }

    private function authenticate(Request $request): void
    {
        if ($request->session()->get('atlas.developer') !== true && $request->session()->get('atlas.editor') !== true) {
            throw new HttpResponseException($this->json(['message' => 'Masuk sebagai developer terlebih dahulu.'], 401));
        }
    }

    private function revision(Request $request): string
    {
        return $request->validate(['revision' => ['required', 'string', 'size:64', 'regex:/^[a-f0-9]{64}$/']])['revision'];
    }

    private function respond(Closure $callback): JsonResponse
    {
        try {
            return $callback();
        } catch (HttpExceptionInterface $exception) {
            return $this->json(['message' => $exception->getMessage() ?: 'Lab tidak ditemukan.'], $exception->getStatusCode());
        } catch (RuntimeException $exception) {
            try {
                report($exception);
            } catch (Throwable) {
            }

            return $this->json(['message' => 'Lab belum dapat diproses. Periksa izin penyimpanan server dan coba lagi.'], 500);
        }
    }

    private function json(array $data, int $status = 200): JsonResponse
    {
        return response()->json($data, $status)->header('Cache-Control', 'no-store, private');
    }
}
