<?php
// Notes a visit to Write, which cannot do it itself because it keeps its storage apart. Only that page asks for this.
declare(strict_types=1);
const LANGUAGE = 'en';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/accounts.php';
require __DIR__ . '/visits.php';

run(function () {
    http_response_code(204);
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && mayOpen('write')) visited('/write/', true);
});
