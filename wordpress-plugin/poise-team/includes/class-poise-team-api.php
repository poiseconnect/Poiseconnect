<?php

defined( 'ABSPATH' ) || exit;

class Poise_Team_API {
	// v1.3.0: neuer Cache-Schlüssel, weil das Cache-Format jetzt topicLabels enthält.
	// Alte v1.2.x-Transients unter "poise_team_cache" laufen innerhalb der TTL aus.
	const CACHE_KEY           = 'poise_team_cache_v2';
	const LAST_KNOWN_GOOD_KEY = 'poise_team_last_known_good';

	public function get_members() {
		$cached = $this->normalize_payload( get_transient( self::CACHE_KEY ) );
		if ( null !== $cached ) {
			return array(
				'members'      => $cached['members'],
				'topic_labels' => $cached['topic_labels'],
				'stale'        => false,
				'error'        => false,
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
				$decoded = is_array( $decoded ) ? $decoded : array();
				$members = $this->validate_members( $decoded );

				if ( null !== $members ) {
					$payload = array(
						'members'      => $members,
						'topic_labels' => $this->validate_topic_labels( $decoded ),
					);
					$ttl = max( 60, absint( apply_filters( 'poise_team_cache_ttl', POISE_TEAM_DEFAULT_CACHE_TTL ) ) );
					set_transient( self::CACHE_KEY, $payload, $ttl );
					update_option( self::LAST_KNOWN_GOOD_KEY, $payload, false );

					return array(
						'members'      => $payload['members'],
						'topic_labels' => $payload['topic_labels'],
						'stale'        => false,
						'error'        => false,
					);
				}
		}

		$last_known_good = $this->normalize_payload( get_option( self::LAST_KNOWN_GOOD_KEY, null ) );
		if ( null !== $last_known_good && ! empty( $last_known_good['members'] ) ) {
			return array(
				'members'      => $last_known_good['members'],
				'topic_labels' => $last_known_good['topic_labels'],
				'stale'        => true,
				'error'        => false,
			);
		}

		return array(
			'members'      => array(),
			'topic_labels' => array(),
			'stale'        => false,
			'error'        => true,
		);
	}

	public function clear_cache() {
		delete_transient( self::CACHE_KEY );
		// v1.2.x-Transient ebenfalls entfernen, damit kein Altformat liegen bleibt.
		delete_transient( 'poise_team_cache' );
	}

	/**
	 * Vereinheitlicht Cache-/Option-Inhalte. Unterstützt das v1.2.x-Altformat
	 * (reine Memberliste in der Last-known-good-Option) ohne Labels.
	 */
	private function normalize_payload( $value ) {
		if ( ! is_array( $value ) ) {
			return null;
		}

		if ( isset( $value['members'] ) && is_array( $value['members'] ) ) {
			return array(
				'members'      => $value['members'],
				'topic_labels' => ( isset( $value['topic_labels'] ) && is_array( $value['topic_labels'] ) ) ? $value['topic_labels'] : array(),
			);
		}

		// Altformat: nummerische Liste von Member-Arrays.
		if ( array() === $value || isset( $value[0] ) ) {
			return array(
				'members'      => array_values( $value ),
				'topic_labels' => array(),
			);
		}

		return null;
	}

	/**
	 * Übernimmt nur geprüfte topicLabels: gültige, unveränderte Schlüssel
	 * (sanitize_key-stabil) und nicht-leere, bereinigte Textlabels.
	 */
	private function validate_topic_labels( $decoded ) {
		if ( ! isset( $decoded['topicLabels'] ) || ! is_array( $decoded['topicLabels'] ) ) {
			return array();
		}

		$labels = array();
		foreach ( $decoded['topicLabels'] as $key => $label ) {
			$raw_key   = (string) $key;
			$clean_key = sanitize_key( $raw_key );
			if ( '' === $clean_key || $clean_key !== $raw_key ) {
				continue;
			}
			if ( ! is_scalar( $label ) ) {
				continue;
			}
			$clean_label = sanitize_text_field( (string) $label );
			if ( '' === $clean_label || strlen( $clean_label ) > 120 ) {
				continue;
			}
			$labels[ $clean_key ] = $clean_label;
		}

		return $labels;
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
