<?php
// The privacy page. It says what the code of this website does, so change it together with what is saved.
declare(strict_types=1);
const LANGUAGE = 'de';
require __DIR__ . '/../coaching/lib.php';
require __DIR__ . '/../impressum/legal.php';

legalPage('datenschutz', 'Datenschutz', function (array $d) { ?>
<section><h2>Das Wichtigste</h2><div><p>Diese Website zeigt keine Werbung und gibt nichts an Analysedienste weiter. Schriften, Bilder und Programme kommen vom eigenen Server.</p></div></section>
<section><h2>Verantwortlich</h2><div><?php sender($d) ?></div></section>
<section><h2>Aufruf der Website</h2><div>
<p>Beim Aufruf verarbeitet der Webserver die IP-Adresse, den Zeitpunkt, die aufgerufene Adresse, die zuvor besuchte Seite, den Browser und das Betriebssystem. Ohne diese Daten lässt sich die Seite nicht ausliefern. Die Protokolle helfen, Fehler zu finden und Angriffe abzuwehren. Der Anbieter bewahrt sie höchstens 14 Tage auf.</p>
<p>Die Website liegt bei der netcup GmbH, Emmy-Noether-Straße 10, 76131 Karlsruhe.</p>
<p>Rechtsgrundlage ist das berechtigte Interesse an einer sicheren und funktionierenden Website (Art. 6 Abs. 1 Buchst. f DSGVO).</p></div></section>
<section><h2>Zählung der Besuche</h2><div>
<p>Um zu sehen, welche Seiten genutzt werden, notiert die Website den Zeitpunkt, die Seite, die Art von Browser und Gerät und bei angemeldeten Personen das Konto. Ein Prüfwert aus IP-Adresse und Browser unterscheidet die Besuche eines Tages. Am nächsten Tag ist er ein anderer. Die IP-Adresse selbst wird dabei nicht gespeichert, und es wird kein Cookie gesetzt.</p>
<p>Die Notizen liegen verschlüsselt auf dem Server und werden nach 30 Tagen gelöscht. Rechtsgrundlage ist das berechtigte Interesse, die Website zu verbessern (Art. 6 Abs. 1 Buchst. f DSGVO).</p></div></section>
<section><h2>Coaching</h2><div>
<p>Wer eine Frage schickt, gibt Thema, Frage und je nach Wunsch E-Mail-Adresse, Termin und Dateien an. Diese Angaben dienen nur dazu, die Frage zu beantworten. Sie liegen verschlüsselt auf dem Server. Antworten und Hinweise auf neue Fragen gehen per E-Mail raus.</p>
<p>Fragen und Dateien bleiben gespeichert, bis sie gelöscht werden. In den Sicherungen verschwinden sie 14 Tage später. Eine kurze Nachricht genügt, um sie löschen zu lassen.</p>
<p>Gegen Missbrauch zählt die Website Nachrichten und Anmeldeversuche je Anschluss, mit einem Prüfwert statt der IP-Adresse. Er gilt höchstens einen Tag. Rechtsgrundlage ist das berechtigte Interesse, Fragen zu beantworten und das Formular zu schützen (Art. 6 Abs. 1 Buchst. f DSGVO).</p></div></section>
<section><h2>Weltkarte und Konten</h2><div>
<p>Ohne Konto bleibt der Lernstand auf dem eigenen Gerät. Mit Konto speichert der Server den gewählten Namen, das Passwort als Prüfwert und den Lernstand, damit er auf jedem Gerät da ist. Wer in einem Live-Duell mitspielt, sieht die Namen der anderen. Wen Aaron eingeladen hat, der sieht auch, welche anderen Eingeladenen die Weltkarte gerade geöffnet haben, spielen oder auf ein Duell warten. Dafür merkt sich der Server nur den letzten Moment. Nach etwa einer halben Minute ohne die Seite steht niemand mehr als online in der Liste.</p>
<p>Eingeladene können auf einem Gerät Mitteilungen über Einladungen zum Live-Duell einschalten. Dann speichert der Server eine Adresse, die der Browser dafür beim Dienst seines Herstellers anlegt, zum Beispiel bei Apple, Google, Mozilla oder Microsoft, und den Schlüssel dazu. Jede Mitteilung geht über diesen Dienst. Er sieht, wann eine kommt, aber nicht, was darin steht, denn sie ist verschlüsselt. Die Dienste können Daten auch außerhalb der EU verarbeiten. Andere Eingeladene sehen dann, dass diese Person per Mitteilung erreichbar ist. Grundlage ist die Einwilligung (Art. 6 Abs. 1 Buchst. a DSGVO). Sie lässt sich jederzeit auf der Weltkarte mit „Ausschalten“ widerrufen. Dabei und beim Abmelden löscht der Server die Adresse. In den Sicherungen verschwindet sie 14 Tage später. Ein Cookie, das bis zu 400 Tage gilt, merkt sich, welche Adresse zu diesem Gerät gehört.</p>
<p>Ein Konto braucht nur einen Namen und ein Passwort. Der Name muss nicht der echte sein. Wer ein Konto anlegt oder nutzt, wird bei den Besuchen damit notiert, solange das Gerät angemeldet ist. Das Konto lässt sich jederzeit unter <a href="/signin/">aaronlab.de/signin</a> löschen und bleibt sonst bestehen. In den Sicherungen verschwindet es 14 Tage später. Grundlage ist die Nutzung des Kontos (Art. 6 Abs. 1 Buchst. b DSGVO).</p></div></section>
<section><h2>Cookies und Speicher im Browser</h2><div>
<p>Die Website speichert im Browser nur, was für gewünschte Funktionen nötig ist: helle oder dunkle Ansicht, Entwürfe, den Lernstand der Weltkarte und die Anmeldung. Cookies für die Anmeldung, die eigenen Fragen und den Lernstand gelten bis zu 400 Tage. Dafür ist keine Einwilligung nötig (§ 25 Abs. 2 Nr. 2 TDDDG).</p></div></section>
<section><h2>E-Mail</h2><div><p>Wer eine E-Mail schreibt, dessen Angaben werden genutzt, um zu antworten, und gelöscht, sobald sie nicht mehr gebraucht werden (Art. 6 Abs. 1 Buchst. f DSGVO).</p></div></section>
<section><h2>Links zu anderen Seiten</h2><div><p>Links zu anderen Websites wie GitHub übertragen erst beim Anklicken Daten dorthin. Die Seiten unter aaronlab.de/hiestand haben eine <a href="/hiestand/datenschutz.html">eigene Datenschutzerklärung</a>.</p></div></section>
<section><h2>Deine Rechte</h2><div>
<p>Du kannst Auskunft über deine Daten verlangen und sie berichtigen, löschen, einschränken oder übertragen lassen (Art. 15 bis 20 DSGVO). Eine Nachricht an die Adresse oben genügt.</p>
<p><b>Widerspruch:</b> Werden Daten aufgrund eines berechtigten Interesses verarbeitet, kannst du dem aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit widersprechen (Art. 21 DSGVO).</p>
<p>Du kannst dich auch bei einer Datenschutzaufsichtsbehörde beschweren, zum Beispiel an deinem Wohnort (Art. 77 DSGVO).</p></div></section>
<section><h2>Stand</h2><div><p>Dezember 2026</p></div></section>
<?php });
