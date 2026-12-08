<?php
/**
 * Lokaler Prüfharnisch ohne WordPress-Installation.
 *
 * Deckt ab:
 * 1. v1.3.0 mit neuer API (topicLabels): API-Labels haben Vorrang.
 * 2. v1.3.0 mit alter API (ohne topicLabels): neue Fallback-Labels greifen.
 * 3. Legacy-Last-known-good (v1.2.x-Memberliste): wird normalisiert,
 *    alte krankheitsbezogene Labels erscheinen nicht erneut.
 * 4. Validierung: manipulierte Schlüssel/Labels werden verworfen.
 * 5. Cache: neuer versionierter Schlüssel, clear_cache räumt Altformat ab.
 *
 * Aufruf: php tests/run-plugin-checks.php
 */

error_reporting( E_ALL );

// ---- Minimale WordPress-Stubs -------------------------------------------
define( 'ABSPATH', __DIR__ . '/' );

$GLOBALS['poise_test_transients'] = array();
$GLOBALS['poise_test_options']    = array();
$GLOBALS['poise_test_response']   = null;

function get_transient( $key ) {
	return $GLOBALS['poise_test_transients'][ $key ] ?? false;
}
function set_transient( $key, $value, $ttl ) {
	$GLOBALS['poise_test_transients'][ $key ] = $value;
	return true;
}
function delete_transient( $key ) {
	unset( $GLOBALS['poise_test_transients'][ $key ] );
	return true;
}
function get_option( $key, $default = false ) {
	return $GLOBALS['poise_test_options'][ $key ] ?? $default;
}
function update_option( $key, $value, $autoload = null ) {
	$GLOBALS['poise_test_options'][ $key ] = $value;
	return true;
}
function apply_filters( $hook, $value ) {
	return $value;
}
function wp_remote_get( $url, $args = array() ) {
	return $GLOBALS['poise_test_response'];
}
function is_wp_error( $value ) {
	return $value instanceof WP_Error;
}
class WP_Error {}
function wp_remote_retrieve_response_code( $response ) {
	return $response['code'] ?? 0;
}
function wp_remote_retrieve_body( $response ) {
	return $response['body'] ?? '';
}
function absint( $value ) {
	return abs( (int) $value );
}
function sanitize_key( $key ) {
	$key = strtolower( (string) $key );
	return preg_replace( '/[^a-z0-9_\-]/', '', $key );
}
function sanitize_text_field( $value ) {
	$value = (string) $value;
	$value = wp_strip_all_tags_stub( $value );
	$value = preg_replace( '/[\r\n\t ]+/', ' ', $value );
	return trim( $value );
}
function wp_strip_all_tags_stub( $value ) {
	return trim( strip_tags( $value ) );
}
function esc_url_raw( $value ) {
	return filter_var( $value, FILTER_VALIDATE_URL ) ? $value : '';
}
function wp_http_validate_url( $value ) {
	return (bool) filter_var( $value, FILTER_VALIDATE_URL );
}
function esc_html( $value ) {
	return htmlspecialchars( (string) $value, ENT_QUOTES, 'UTF-8' );
}
function esc_attr( $value ) {
	return htmlspecialchars( (string) $value, ENT_QUOTES, 'UTF-8' );
}
function esc_url( $value ) {
	return esc_url_raw( $value );
}
function esc_html__( $text, $domain = null ) {
	return $text;
}
function esc_html_e( $text, $domain = null ) {
	echo esc_html( $text );
}
function esc_attr_e( $text, $domain = null ) {
	echo esc_attr( $text );
}
function __( $text, $domain = null ) {
	return $text;
}
function shortcode_atts( $defaults, $atts, $shortcode = '' ) {
	$atts = (array) $atts;
	$out  = array();
	foreach ( $defaults as $name => $default ) {
		$out[ $name ] = array_key_exists( $name, $atts ) ? $atts[ $name ] : $default;
	}
	return $out;
}
function add_shortcode( $tag, $callback ) {}
function add_action( $hook, $callback ) {}
function wp_enqueue_style( $handle ) {}
function wp_enqueue_script( $handle ) {}
function wp_register_style( $handle, $src, $deps, $ver ) {}
function wp_register_script( $handle, $src, $deps, $ver, $footer ) {}
function wp_unique_id( $prefix = '' ) {
	static $i = 0;
	return $prefix . ( ++$i );
}
function get_posts( $args = array() ) {
	return array();
}
function wp_json_encode( $value ) {
	return json_encode( $value );
}
function wp_strtoupper( $value ) {
	return mb_strtoupper( (string) $value, 'UTF-8' );
}
function wp_substr( $value, $start, $length = null ) {
	return null === $length ? mb_substr( (string) $value, $start ) : mb_substr( (string) $value, $start, $length );
}

define( 'POISE_TEAM_DEFAULT_API_URL', 'https://app.example.invalid/api/public-team-members' );
define( 'POISE_TEAM_DEFAULT_CACHE_TTL', 600 );
define( 'POISE_TEAM_PLUGIN_URL', 'https://wp.example.invalid/wp-content/plugins/poise-team/' );

require __DIR__ . '/../includes/class-poise-team-api.php';
require __DIR__ . '/../includes/class-poise-team-shortcode.php';

// ---- Hilfsfunktionen ------------------------------------------------------
$failures = 0;
function check( $label, $condition ) {
	global $failures;
	if ( $condition ) {
		echo "OK   {$label}\n";
	} else {
		$failures++;
		echo "FAIL {$label}\n";
	}
}

function reset_state() {
	$GLOBALS['poise_test_transients'] = array();
	$GLOBALS['poise_test_options']    = array();
	$GLOBALS['poise_test_response']   = null;
}

function api_response( $payload ) {
	return array( 'code' => 200, 'body' => json_encode( $payload ) );
}

$fixture = json_decode( file_get_contents( __DIR__ . '/public-team-members.fixture.json' ), true );

$approved = array(
	'partnerschaft_beziehung'  => 'Partnerschaft & Beziehung',
	'beruf_ziele_orientierung' => 'Beruf, Ziele & Orientierung',
	'emotionales_essen'        => 'Essverhalten & Emotionen',
	'depressive_verstimmung'   => 'Innere Leere & Selbstzweifel',
	'stress'                   => 'Stress & Überforderung',
	'burnout'                  => 'Erschöpfung & Dauerbelastung',
	'selbstwert_selbstliebe'   => 'Selbstwert & Selbstliebe',
	'angst_panik'              => 'Ängste & innere Unruhe',
	'krankheit_psychosomatik'  => 'Körperliches & seelisches Wohlbefinden',
	'angehoerige'              => 'Angehörige',
	'sexualitaet'              => 'Sexualität',
	'trauer'                   => 'Trauer & Verlust',
	'mutterschaft'             => 'Mutterschaft',
);

// ---- Szenario A: neue API mit topicLabels --------------------------------
reset_state();
$GLOBALS['poise_test_response'] = api_response( $fixture );
$api    = new Poise_Team_API();
$result = $api->get_members();

check( 'A1: API-Antwort ohne Fehler', false === $result['error'] );
check( 'A2: Alle 13 validierten topicLabels übernommen', $result['topic_labels'] === $approved );
check( 'A3: Cache nutzt versionierten Schlüssel', isset( $GLOBALS['poise_test_transients']['poise_team_cache_v2'] ) );

$shortcode = new Poise_Team_Shortcode( $api );
$html      = $shortcode->render();
check( 'A4: Teamfilter zeigt neues Label (Stress & Überforderung)', false !== strpos( $html, 'Stress &amp; Überforderung' ) );
check( 'A5: Kein altes Label "Depressive Verstimmung" im Output', false === strpos( $html, 'Depressive Verstimmung' ) );

$topic_html = $shortcode->render_topic_coaches( array( 'topic' => 'burnout' ) );
check( 'A6: Themen-Shortcode nutzt zentrales Label', false !== strpos( $topic_html, 'Erschöpfung &amp; Dauerbelastung' ) );
$topic_html_custom = $shortcode->render_topic_coaches( array( 'topic' => 'burnout', 'label' => 'Redaktioneller Titel' ) );
check( 'A7: Redaktionelles label-Attribut behält Vorrang', false !== strpos( $topic_html_custom, 'Redaktioneller Titel' ) );

// ---- Szenario B: alte API ohne topicLabels (v1.3.0-Fallback) --------------
reset_state();
$legacy_api_payload = array( 'members' => $fixture['members'] );
$GLOBALS['poise_test_response'] = api_response( $legacy_api_payload );
$api    = new Poise_Team_API();
$result = $api->get_members();

check( 'B1: Alte API-Antwort ohne Fehler', false === $result['error'] );
check( 'B2: topic_labels leer (kein API-Wörterbuch)', array() === $result['topic_labels'] );

$shortcode = new Poise_Team_Shortcode( $api );
$html      = $shortcode->render();
check( 'B3: Fallback zeigt neues Label (Ängste & innere Unruhe)', false !== strpos( $html, 'Ängste &amp; innere Unruhe' ) );
check( 'B4: Fallback zeigt kein altes Label (Angst & Panikattacken)', false === strpos( $html, 'Panikattacken' ) );
$topic_html = $shortcode->render_topic_coaches( array( 'topic' => 'stress' ) );
check( 'B5: Themen-Shortcode fällt auf neues lokales Label zurück', false !== strpos( $topic_html, 'Stress &amp; Überforderung' ) );

// ---- Szenario C: API-Ausfall mit v1.2.x-Last-known-good -------------------
reset_state();
$GLOBALS['poise_test_response'] = new WP_Error();
$GLOBALS['poise_test_options']['poise_team_last_known_good'] = $fixture['members']; // Altformat: reine Liste
$api    = new Poise_Team_API();
$result = $api->get_members();

check( 'C1: Legacy-Datensatz wird als stale geliefert', true === $result['stale'] && false === $result['error'] );
check( 'C2: Legacy-Datensatz ohne Labels normalisiert', array() === $result['topic_labels'] );
$shortcode = new Poise_Team_Shortcode( $api );
$html      = $shortcode->render();
check( 'C3: Auch mit Alt-Cache erscheinen die neuen Bezeichnungen', false !== strpos( $html, 'Erschöpfung &amp; Dauerbelastung' ) && false === strpos( $html, 'Depressive Verstimmung' ) );

// ---- Szenario D: API-Ausfall ohne Daten -----------------------------------
reset_state();
$GLOBALS['poise_test_response'] = new WP_Error();
$api    = new Poise_Team_API();
$result = $api->get_members();
check( 'D1: Fehlerzustand ohne Daten', true === $result['error'] && array() === $result['members'] );
$shortcode = new Poise_Team_Shortcode( $api );
check( 'D2: Fehlerhinweis statt Verzeichnis', false !== strpos( $shortcode->render(), 'poise-team--error' ) );

// ---- Szenario E: manipulierte topicLabels werden verworfen ----------------
reset_state();
$tampered = $fixture;
$tampered['topicLabels'] = array(
	'stress'                  => 'Stress & Überforderung',
	'Tampered Key'            => 'Ungültig',
	'injection'               => '<script>alert(1)</script>',
	'angst_panik'             => array( 'kein', 'string' ),
	'depressive_verstimmung'  => str_repeat( 'x', 500 ),
	''                        => 'Leer',
);
$GLOBALS['poise_test_response'] = api_response( $tampered );
$api    = new Poise_Team_API();
$result = $api->get_members();

check( 'E1: Nur gültige Schlüssel übernommen', array( 'stress' ) === array_keys( array_diff_key( $result['topic_labels'], array( 'injection' => 1 ) ) ) || array_keys( $result['topic_labels'] ) === array( 'stress', 'injection' ) );
check( 'E2: Script-Tags aus Labels entfernt', ! isset( $result['topic_labels']['injection'] ) || false === strpos( $result['topic_labels']['injection'], '<script>' ) );
check( 'E3: Überlange Labels verworfen', ! isset( $result['topic_labels']['depressive_verstimmung'] ) );
check( 'E4: Nicht-skalare Labels verworfen', ! isset( $result['topic_labels']['angst_panik'] ) );
$shortcode = new Poise_Team_Shortcode( $api );
$html      = $shortcode->render();
check( 'E5: Verworfene Schlüssel fallen auf lokale Labels zurück', false !== strpos( $html, 'Ängste &amp; innere Unruhe' ) );
check( 'E6: Kein unescaptes Script im Output', false === strpos( $html, '<script>alert(1)</script>' ) );

// ---- Szenario F: Cache-Invalidierung --------------------------------------
reset_state();
$GLOBALS['poise_test_transients']['poise_team_cache']    = $fixture['members']; // Altes v1.2.x-Transient
$GLOBALS['poise_test_transients']['poise_team_cache_v2'] = array( 'members' => $fixture['members'], 'topic_labels' => $approved );
$api = new Poise_Team_API();
$result = $api->get_members();
check( 'F1: Neues Transient wird gelesen, Altformat ignoriert', $result['topic_labels'] === $approved );
$api->clear_cache();
check( 'F2: clear_cache entfernt neues und altes Transient', ! isset( $GLOBALS['poise_test_transients']['poise_team_cache_v2'] ) && ! isset( $GLOBALS['poise_test_transients']['poise_team_cache'] ) );

echo $failures ? "\n{$failures} Prüfung(en) fehlgeschlagen.\n" : "\nAlle Plugin-Prüfungen bestanden.\n";
exit( $failures ? 1 : 0 );
