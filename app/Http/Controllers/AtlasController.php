<?php

namespace App\Http\Controllers;

use App\Services\LabLibrary;
use App\Services\TutorialLibrary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class AtlasController extends Controller
{
    public function __construct(private TutorialLibrary $library, private LabLibrary $labs) {}

    public function index(Request $request): View
    {
        return $this->renderPage($request, 'explore');
    }

    public function library(Request $request): View
    {
        return $this->renderPage($request, 'library');
    }

    public function labs(Request $request): View
    {
        return $this->renderPage($request, 'labs');
    }

    public function lab(Request $request, string $lab = 'repair-nginx'): View
    {
        return $this->renderPage($request, 'lab', null, $lab);
    }

    public function subatlas(Request $request, string $category): View
    {
        return $this->renderPage($request, 'subatlas', $category);
    }

    private function renderPage(Request $request, string $page, ?string $category = null, ?string $labId = null): View
    {
        $snapshot = $this->library->snapshot();
        $chapter = $category ? collect($snapshot['categories'])->firstWhere('id', $category) : null;
        abort_if($category && ! $chapter, 404);

        $boot = [
            'page' => $page,
            'urls' => [
                'atlas' => route('atlas', absolute: false),
                'library' => route('library', absolute: false),
                'labs' => route('labs.index', absolute: false),
            ],
            ...$snapshot,
            'labs' => $this->labs->summaries(),
            'activeChapter' => $category,
            'subatlasUrl' => route('subatlas', ['category' => '__category__'], absolute: false),
            'terms' => $this->library->terms(),
            'developer' => $request->session()->get('atlas.developer') === true || $request->session()->get('atlas.editor') === true,
        ];

        if ($page === 'labs') {
            $filters = [];
            foreach (['q', 'category', 'difficulty'] as $key) {
                $value = $request->query($key, '');
                $filters[$key] = is_string($value) ? mb_substr(trim($value), 0, 200) : '';
            }
            $boot['catalogFilters'] = $filters;
            $boot['catalogLabs'] = array_values(array_filter($boot['labs'], function (array $lab) use ($filters, $snapshot): bool {
                $category = collect($snapshot['categories'])->firstWhere('id', $lab['category_id']);
                $text = mb_strtolower($lab['title'].' '.$lab['summary'].' '.($category['name'] ?? ''));

                return ($filters['q'] === '' || str_contains($text, mb_strtolower($filters['q'])))
                    && ($filters['category'] === '' || $lab['category_id'] === $filters['category'])
                    && ($filters['difficulty'] === '' || $lab['difficulty'] === $filters['difficulty']);
            }));
        }

        if ($page === 'lab') {
            $definition = $this->labs->find($labId ?? 'repair-nginx');
            $lesson = collect($snapshot['lessons'])->firstWhere('id', $definition['lesson_id']);
            $boot['lab'] = [
                ...$definition,
                'lessonId' => $lesson['id'] ?? null,
                'lessonTitle' => $lesson['title'] ?? null,
                'lessonUrl' => $lesson ? route('lessons.show', ['lesson' => $lesson['id']], absolute: false) : null,
                'backUrl' => route('labs.index', absolute: false),
            ];
        }

        return view('atlas', ['page' => $page, 'chapter' => $chapter, 'boot' => $boot]);
    }

    public function lesson(string $lesson): JsonResponse
    {
        $entry = $this->library->find($lesson);
        $entry['html'] = $this->library->render($entry['content']);
        unset($entry['content']);

        return response()->json($entry);
    }
}
