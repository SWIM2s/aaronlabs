<?php
// Loads and saves documents for write.js. Everything here needs the private link.
//   GET  ?list                      all documents, without their text
//   GET  ?doc=ID                    one document
//   GET  ?doc=ID&picture=NAME       a picture of a document
//   POST ?doc=ID&picture=NAME       keeps a picture; the body is the file
//   POST with JSON                  {do: "save" | "delete" | "open" | "out", ...}
declare(strict_types=1);
require __DIR__ . '/store.php';

function reply(array $data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

function save(array $in): array
{
    $id = $in['id'] ?? null;
    $text = $in['text'] ?? null;
    $rev = $in['rev'] ?? null;
    $by = $in['by'] ?? null;
    $title = $in['title'] ?? null;
    if (!isId($id) || !is_string($text) || !is_int($rev) || !isId($by) || !is_string($title)) reply(['error' => 'incomplete'], 400);
    if (strlen($text) > MAX_TEXT) reply(['error' => 'too long'], 413);
    return locked(function () use ($id, $text, $rev, $by, $title, $in) {
        $old = document($id);
        // Changed on another device since this one loaded it, or deleted there. Nothing is overwritten.
        // A save by the same open page is fine: then only the answer to its last save got lost
        if (($old['rev'] ?? 0) !== $rev && ($old === null || $old['by'] !== $by) && ($old['text'] ?? null) !== $text) reply(['error' => 'changed elsewhere'], 409);
        $pictures = $old['pictures'] ?? [];
        // A copy brings the pictures of its original along
        $from = $in['from'] ?? null;
        if ($old === null && isId($from) && $source = document($from)) {
            foreach ($source['pictures'] as $name) {
                $picture = reveal("/pictures/$from-$name");
                if ($picture !== null) { keep("/pictures/$id-$name", $picture); $pictures[] = $name; }
            }
        }
        $new = ['title' => mb_substr($title, 0, 200), 'text' => $text, 'at' => time(), 'rev' => ($old['rev'] ?? 0) + 1, 'by' => $by, 'pictures' => $pictures];
        saveDocument($id, $new);
        return ['rev' => $new['rev'], 'at' => $new['at'], 'pictures' => $pictures];
    });
}

function savePicture(string $id, string $name): array
{
    $content = (string) file_get_contents('php://input', false, null, 0, MAX_PICTURE + 1);
    if (strlen($content) > MAX_PICTURE) reply(['error' => 'too large'], 413);
    $starts = substr($name, -4) === '.png' ? "\x89PNG" : "\xFF\xD8\xFF";
    if (strncmp($content, $starts, strlen($starts)) !== 0) reply(['error' => 'not a picture'], 400);
    return locked(function () use ($id, $name, $content) {
        $d = document($id);
        if (!$d) reply(['error' => 'gone'], 404);
        if (in_array($name, $d['pictures'], true)) reply(['error' => 'name taken'], 409);
        keep("/pictures/$id-$name", $content);
        $d['pictures'][] = $name;
        saveDocument($id, $d);   // the count stays, because the text is the same
        return ['pictures' => $d['pictures']];
    });
}

function delete(string $id): void
{
    locked(function () use ($id) {
        foreach (document($id)['pictures'] ?? [] as $name) @unlink(store("/pictures/$id-$name"));
        @unlink(store("/documents/$id"));
    });
}

privateHeaders();
checkOrigin();
try {
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $id = $_GET['doc'] ?? null;
    $name = $_GET['picture'] ?? null;
    $in = $post && $name === null ? json_decode((string) file_get_contents('php://input'), true, 8) : null;
    if ($post && $name === null && !is_array($in)) reply(['error' => 'incomplete'], 400);

    if (($in['do'] ?? '') === 'open') {
        if (!right($in['key'] ?? null)) reply(['error' => 'wrong link'], 403);
        remember($in['key']);
        reply(['ok' => true]);
    }
    if (!signedIn()) reply(['error' => 'signed out'], 401);

    if ($post) {
        if ($name !== null) reply(isId($id) && isPicture($name) ? savePicture($id, $name) : ['error' => 'incomplete'], isId($id) && isPicture($name) ? 200 : 400);
        switch ($in['do'] ?? '') {
            case 'save': reply(save($in));
            case 'delete': if (isId($in['id'] ?? null)) delete($in['id']); reply(['ok' => true]);
            case 'out': remember(''); reply(['ok' => true]);
        }
        reply(['error' => 'unknown'], 400);
    }
    if (isset($_GET['list'])) reply(['documents' => documents()]);
    $d = isId($id) ? document($id) : null;
    if (!$d) reply(['error' => 'gone'], 404);
    if ($name === null) reply($d);
    $picture = isPicture($name) ? reveal("/pictures/$id-$name") : null;
    if ($picture === null) reply(['error' => 'gone'], 404);
    header('Content-Type: ' . (substr($name, -4) === '.png' ? 'image/png' : 'image/jpeg'));
    header('Content-Length: ' . strlen($picture));
    echo $picture;
} catch (Throwable $error) {
    error_log('write: ' . $error);
    reply(['error' => 'server'], 500);
}
