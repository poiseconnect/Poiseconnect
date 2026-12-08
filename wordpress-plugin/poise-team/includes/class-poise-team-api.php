<?php

defined( 'ABSPATH' ) || exit;

class Poise_Team_API {
	const CACHE_KEY           = 'poise_team_cache';
	const LAST_KNOWN_GOOD_KEY = 'poise_team_last_known_good';

	public function get_members() {
		$cached = get_transient( self::CACHE_KEY );
		if ( is_array( $cached ) ) {
			return array(
				'members' => $cached,
				'stale'   => false,
				'error'   => false,
			);
		}

		$response = wp_remote_get(
			apply_filters( 'poise_team_api_url', POISE_TEAM_DEFAULT_API_URL ),
			array(
				'timeout' => 8,
				'headers' => array(
					'Accept' => 'application/json',
				),
			)
		);

		if ( ! is_wp_error( $response ) && 200 === wp_remote_retrieve_response_code( $response ) ) {
				$decoded = json_decode( wp_remote_retrieve_body( $response ), true );
				$members = $this->validate_members( is_array( $decoded ) ? $decoded : array() );

				if ( null !== $members ) {
					$ttl = max( 60, absint( apply_filters( 'poise_team_cache_ttl', POISE_TEAM_DEFAULT_CACHE_TTL ) ) );
					set_transient( self::CACHE_KEY, $members, $ttl );
					update_option( self::LAST_KNOWN_GOOD_KEY, $members, false );

					return array(
						'members' => $members,
						'stale'   => false,
						'error'   => false,
					);
				}
		}

		$last_known_good = get_option( self::LAST_KNOWN_GOOD_KEY, null );
		if ( is_array( $last_known_good ) && ! empty( $last_known_good ) ) {
			return array(
				'members' => $last_known_good,
				'stale'   => true,
				'error'   => false,
			);
		}

		return array(
			'members' => array(),
			'stale'   => false,
			'error'   => true,
		);
	}

	public function clear_cache() {
		delete_transient( self::CACHE_KEY );
	}

	private function validate_members( $decoded ) {
		if ( ! isset( $decoded['members'] ) || ! is_array( $decoded['members'] ) ) {
			return null;
		}

		$members = array();
		foreach ( $decoded['members'] as $member ) {
			if ( ! is_array( $member ) || empty( $member['id'] ) || empty( $member['name'] ) ) {
				continue;
			}

			$members[] = array(
				'id'                  => (string) $member['id'],
				'name'                => (string) $member['name'],
				'role'                => isset( $member['role'] ) ? (string) $member['role'] : '',
				'educationCategories' => $this->string_array( $member['educationCategories'] ?? array() ),
				'short'               => isset( $member['short'] ) ? (string) $member['short'] : '',
				'image'               => $this->safe_url( $member['image'] ?? '' ),
				'video'               => $this->safe_url( $member['video'] ?? '' ),
				'topics'              => $this->string_array( $member['topics'] ?? array() ),
				'topicRelevance'      => $this->topic_relevance( $member['topicRelevance'] ?? array(), $member['topics'] ?? array() ),
				'requestUrl'          => $this->safe_url( $member['requestUrl'] ?? '' ),
			);
		}

		return $members;
	}

	private function topic_relevance( $value, $topics ) {
		if ( ! is_array( $value ) || ! is_array( $topics ) ) {
			return array();
		}

		$allowed = $this->string_array( $topics );
		$relevance = array();
		foreach ( $value as $topic => $score ) {
			if ( in_array( (string) $topic, $allowed, true ) && is_numeric( $score ) && (float) $score > 0 ) {
				$relevance[ (string) $topic ] = (float) $score;
			}
		}

		return $relevance;
	}

	private function string_array( $value ) {
		if ( ! is_array( $value ) ) {
			return array();
		}

		return array_values(
			array_filter(
				array_map(
					static function( $item ) {
						return is_scalar( $item ) ? (string) $item : '';
					},
					$value
				)
			)
		);
	}

	private function safe_url( $value ) {
		$url = esc_url_raw( is_scalar( $value ) ? (string) $value : '' );
		return wp_http_validate_url( $url ) ? $url : '';
	}
}
