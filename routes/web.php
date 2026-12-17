<?php

use App\Http\Controllers\AtlasController;
use App\Http\Controllers\EditorController;
use App\Http\Controllers\LabController;
use Illuminate\Support\Facades\Route;

Route::get('/', [AtlasController::class, 'index'])->name('atlas');
Route::get('/library', [AtlasController::class, 'library'])->name('library');
Route::get('/labs', [AtlasController::class, 'labs'])->name('labs.index');
Route::get('/labs/repair-nginx', [AtlasController::class, 'lab'])->defaults('lab', 'repair-nginx')->name('labs.repair-nginx');
Route::get('/labs/{lab}', [AtlasController::class, 'lab'])->where('lab', '[a-z0-9]+(?:-[a-z0-9]+)*')->name('labs.show');
Route::get('/subatlas/{category}', [AtlasController::class, 'subatlas'])->name('subatlas');
Route::get('/lessons/{lesson}', [AtlasController::class, 'lesson'])->name('lessons.show');

Route::prefix('developer')->name('developer.')->group(function (): void {
    Route::post('/login', [EditorController::class, 'login'])->name('login');
    Route::post('/logout', [EditorController::class, 'logout'])->name('logout');
    Route::get('/lessons/{lesson}', [EditorController::class, 'show'])->name('lessons.show');
    Route::post('/lessons', [EditorController::class, 'store'])->name('lessons.store');
    Route::put('/lessons/{lesson}', [EditorController::class, 'update'])->name('lessons.update');
    Route::delete('/lessons/{lesson}', [EditorController::class, 'destroy'])->name('lessons.destroy');
    Route::get('/config', [EditorController::class, 'configuration'])->name('config');
    Route::put('/settings', [EditorController::class, 'settings'])->name('settings');
    Route::post('/categories', [EditorController::class, 'storeCategory'])->name('categories.store');
    Route::put('/categories/{category}', [EditorController::class, 'updateCategory'])->name('categories.update');
    Route::delete('/categories/{category}', [EditorController::class, 'destroyCategory'])->name('categories.destroy');
    Route::get('/labs', [LabController::class, 'index'])->name('labs.index');
    Route::post('/labs/preview', [LabController::class, 'preview'])->name('labs.preview');
    Route::post('/labs', [LabController::class, 'store'])->name('labs.store');
    Route::get('/labs/{lab}', [LabController::class, 'show'])->name('labs.show');
    Route::put('/labs/{lab}', [LabController::class, 'update'])->name('labs.update');
    Route::delete('/labs/{lab}', [LabController::class, 'destroy'])->name('labs.destroy');
    Route::post('/preview', [EditorController::class, 'preview'])->name('preview');
});
