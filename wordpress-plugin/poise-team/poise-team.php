<?php
/**
 * Plugin Name: Poise Team
 * Description: Rendert das dynamische Poise-Teamverzeichnis per [poise_team] und kompakte Themen-Coach-Gruppen per [poise_topic_coaches]. Themenbezeichnungen kommen primär aus der Poise-Connect-API (topicLabels) mit lokalem Fallback.
 * Version: 1.3.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author: Poise
 * Text Domain: poise-team
 */

defined( 'ABSPATH' ) || exit;

define( 'POISE_TEAM_VERSION', '1.3.0' );
define( 'POISE_TEAM_PLUGIN_FILE', __FILE__ );
define( 'POISE_TEAM_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'POISE_TEAM_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
define( 'POISE_TEAM_DEFAULT_API_URL', 'https://app.mypoise.de/api/public-team-members' );
define( 'POISE_TEAM_DEFAULT_CACHE_TTL', 600 );

require_once POISE_TEAM_PLUGIN_DIR . 'includes/class-poise-team-api.php';
require_once POISE_TEAM_PLUGIN_DIR . 'includes/class-poise-team-shortcode.php';

function poise_team_bootstrap() {
	$api       = new Poise_Team_API();
	$shortcode = new Poise_Team_Shortcode( $api );

	$shortcode->register();
}
add_action( 'plugins_loaded', 'poise_team_bootstrap' );
