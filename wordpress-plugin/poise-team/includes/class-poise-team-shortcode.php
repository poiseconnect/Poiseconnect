<?php

defined( 'ABSPATH' ) || exit;

class Poise_Team_Shortcode {
	private $api;

	/**
	 * Lokale Fallback-Labels (freigegebene Fassung Dezember 2026).
	 * Primäre Quelle ist das validierte topicLabels-Wörterbuch der
	 * Poise-Connect-API; diese Map greift bei fehlenden oder
	 * unvollständigen API-Daten je Themenschlüssel.
	 */
	private $topics = array(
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

	public function __construct( Poise_Team_API $api ) {
		$this->api = $api;
	}

	public function register() {
		add_shortcode( 'poise_team', array( $this, 'render' ) );
		add_shortcode( 'poise_topic_coaches', array( $this, 'render_topic_coaches' ) );
		add_action( 'wp_enqueue_scripts', array( $this, 'register_assets' ) );
		add_action( 'add_meta_boxes', array( $this, 'register_meta_boxes' ) );
		add_action( 'save_post', array( $this, 'save_coach_id' ) );
		add_action( 'admin_menu', array( $this, 'register_tools_page' ) );
		add_action( 'admin_post_poise_team_clear_cache', array( $this, 'handle_clear_cache' ) );
	}

	public function render_topic_coaches( $atts ) {
		$atts = shortcode_atts(
			array(
				'topic' => '',
				'label' => '',
			),
			$atts,
			'poise_topic_coaches'
		);

		$topic = sanitize_key( $atts['topic'] );
		if ( '' === $topic ) {
			return '';
		}

		$result = $this->api->get_members();
		if ( $result['error'] ) {
			return '';
		}

		$topic_labels = $this->effective_topic_labels( $result );
		if ( ! isset( $topic_labels[ $topic ] ) ) {
			return '';
		}

		$members = $this->rank_topic_members( $result['members'], $topic );
		$count   = count( $members );
		if ( 0 === $count ) {
			return '';
		}

		// Redaktionell gesetztes label-Attribut hat bewusst Vorrang;
		// ohne Attribut gilt die zentrale Bezeichnung aus Poise Connect.
		$label = sanitize_text_field( $atts['label'] );
		$label = '' !== $label ? $label : $topic_labels[ $topic ];
		$shown_members = array_slice( $members, 0, 4 );
		$remaining     = max( 0, $count - count( $shown_members ) );
		$heading       = sprintf( __( 'Coaches zum Thema %s', 'poise-team' ), $label );
		$description   = 1 === $count
			? sprintf( __( 'Dieser Poise Coach begleitet aktuell neue Klient:innen bei %s.', 'poise-team' ), $label )
			: sprintf( __( 'Diese Poise Coaches begleiten aktuell neue Klient:innen bei %s.', 'poise-team' ), $label );
		$cta_url = 'https://mypoise.de/team/';

		wp_enqueue_style( 'poise-team' );

		ob_start();
		?>
		<section class="poise-topic-coaches" aria-label="<?php echo esc_attr( $heading ); ?>">
			<h2 class="poise-topic-coaches__heading"><?php echo esc_html( $heading ); ?></h2>
			<div class="poise-topic-coaches__avatars" aria-label="<?php esc_attr_e( 'Coaches zu diesem Thema', 'poise-team' ); ?>">
				<?php foreach ( $shown_members as $member ) : ?>
					<?php $this->render_topic_avatar( $member ); ?>
				<?php endforeach; ?>
				<?php if ( $remaining > 0 ) : ?>
					<div class="poise-topic-coaches__avatar-item">
						<span class="poise-topic-coaches__count" aria-label="<?php echo esc_attr( sprintf( __( '%d weitere Coaches', 'poise-team' ), $remaining ) ); ?>">+<?php echo esc_html( $remaining ); ?></span>
						<span class="poise-topic-coaches__avatar-name poise-topic-coaches__avatar-name--more"><?php esc_html_e( 'Weitere', 'poise-team' ); ?></span>
					</div>
				<?php endif; ?>
			</div>
			<p class="poise-topic-coaches__description"><?php echo esc_html( $description ); ?></p>
			<?php if ( $cta_url ) : ?>
				<a class="poise-topic-coaches__cta" href="<?php echo esc_url( $cta_url ); ?>">
					<?php esc_html_e( 'Alle Coaches ansehen', 'poise-team' ); ?> <span aria-hidden="true">→</span>
				</a>
			<?php endif; ?>
		</section>
		<?php
		return (string) ob_get_clean();
	}

	private function rank_topic_members( $members, $topic ) {
		$ranked = array();
		foreach ( $members as $index => $member ) {
			$score = isset( $member['topicRelevance'][ $topic ] ) ? (float) $member['topicRelevance'][ $topic ] : 0;
			if ( $score > 0 && in_array( $topic, $member['topics'], true ) ) {
				$ranked[] = array(
					'member' => $member,
					'score'  => $score,
					'index'  => $index,
				);
			}
		}

		usort(
			$ranked,
			static function( $left, $right ) {
				if ( $left['score'] === $right['score'] ) {
					return $left['index'] <=> $right['index'];
				}
				return $left['score'] > $right['score'] ? -1 : 1;
			}
		);

		return array_values( array_map( static function( $entry ) { return $entry['member']; }, $ranked ) );
	}

	private function render_topic_avatar( $member ) {
		$name       = (string) ( $member['name'] ?? '' );
		$first_name = $this->first_name( $name );
		?>
		<div class="poise-topic-coaches__avatar-item">
			<span class="poise-topic-coaches__avatar-wrap">
				<?php if ( ! empty( $member['image'] ) ) : ?>
					<img class="poise-topic-coaches__avatar" src="<?php echo esc_url( $member['image'] ); ?>" alt="<?php echo esc_attr( $name ); ?>" loading="lazy">
				<?php else : ?>
					<span class="poise-topic-coaches__avatar poise-topic-coaches__avatar--fallback" role="img" aria-label="<?php echo esc_attr( $name ); ?>"><?php echo esc_html( wp_strtoupper( wp_substr( $name, 0, 1 ) ) ); ?></span>
				<?php endif; ?>
			</span>
			<?php if ( '' !== $first_name ) : ?>
				<span class="poise-topic-coaches__avatar-name"><?php echo esc_html( $first_name ); ?></span>
			<?php endif; ?>
		</div>
		<?php
	}

	private function first_name( $name ) {
		$trimmed = trim( (string) $name );
		if ( '' === $trimmed ) {
			return '';
		}

		$parts = preg_split( '/\s+/', $trimmed );
		return is_array( $parts ) && isset( $parts[0] ) ? $parts[0] : $trimmed;
	}

	public function register_assets() {
		wp_register_style(
			'poise-team',
			POISE_TEAM_PLUGIN_URL . 'assets/poise-team.css',
			array(),
			POISE_TEAM_VERSION
		);
		wp_register_script(
			'poise-team',
			POISE_TEAM_PLUGIN_URL . 'assets/poise-team.js',
			array(),
			POISE_TEAM_VERSION,
			true
		);
	}

	public function render() {
		wp_enqueue_style( 'poise-team' );
		wp_enqueue_script( 'poise-team' );

		$result  = $this->api->get_members();
		$members = $result['members'];

		if ( $result['error'] ) {
			return '<section class="poise-team poise-team--error"><p>' . esc_html__( 'Unser Team wird gerade aktualisiert. Bitte versuche es in Kürze erneut.', 'poise-team' ) . '</p></section>';
		}

		$topic_options     = $this->available_topics( $members, $this->effective_topic_labels( $result ) );
		$education_options = $this->available_educations( $members );
		$profile_urls      = $this->get_profile_urls( $members );
		$instance_id       = wp_unique_id( 'poise-team-' );

		ob_start();
		?>
		<section class="poise-team" id="<?php echo esc_attr( $instance_id ); ?>" aria-label="<?php esc_attr_e( 'Poise Team', 'poise-team' ); ?>">
			<?php if ( $result['stale'] ) : ?>
				<p class="poise-team__notice"><?php esc_html_e( 'Die Teamübersicht wird gerade aktualisiert.', 'poise-team' ); ?></p>
			<?php endif; ?>

			<div class="poise-team__filters" aria-label="<?php esc_attr_e( 'Team filtern', 'poise-team' ); ?>">
				<?php $this->render_filter_group( 'Themen', 'topics', $topic_options ); ?>
				<?php $this->render_filter_group( 'Ausbildung', 'educations', $education_options ); ?>
			</div>

			<div class="poise-team__result-bar">
				<p class="poise-team__count" aria-live="polite">
					<span data-poise-team-count><?php echo esc_html( count( $members ) ); ?></span>
					<span data-poise-team-count-label><?php echo 1 === count( $members ) ? esc_html__( 'Coach', 'poise-team' ) : esc_html__( 'Coaches', 'poise-team' ); ?></span>
				</p>
				<button class="poise-team__reset" type="button" data-poise-team-reset disabled><?php esc_html_e( 'Filter zurücksetzen', 'poise-team' ); ?></button>
			</div>

			<div class="poise-team__grid" data-poise-team-grid>
				<?php foreach ( $members as $member ) : ?>
					<?php $this->render_member_card( $member, $profile_urls ); ?>
				<?php endforeach; ?>
			</div>

			<div class="poise-team__empty" data-poise-team-empty hidden>
				<p><?php esc_html_e( 'Für diese Kombination haben wir aktuell keine verfügbaren Coaches.', 'poise-team' ); ?></p>
				<button class="poise-team__reset" type="button" data-poise-team-reset><?php esc_html_e( 'Filter zurücksetzen', 'poise-team' ); ?></button>
			</div>

			<div class="poise-team__modal" data-poise-team-modal hidden>
				<div class="poise-team__modal-backdrop" data-poise-team-modal-close></div>
				<div class="poise-team__modal-dialog" role="dialog" aria-modal="true" aria-label="<?php esc_attr_e( 'Vorstellungsvideo', 'poise-team' ); ?>" tabindex="-1">
					<button class="poise-team__modal-close" type="button" data-poise-team-modal-close aria-label="<?php esc_attr_e( 'Video schließen', 'poise-team' ); ?>">&times;</button>
					<div class="poise-team__video-frame" data-poise-team-video-frame></div>
				</div>
			</div>
		</section>
		<?php
		return (string) ob_get_clean();
	}

	private function render_filter_group( $title, $group, $options ) {
		?>
		<fieldset class="poise-team__filter-group">
			<legend><?php echo esc_html( $title ); ?></legend>
			<div class="poise-team__checkboxes">
				<?php foreach ( $options as $value => $label ) : ?>
					<?php $id = wp_unique_id( 'poise-team-filter-' ); ?>
					<label for="<?php echo esc_attr( $id ); ?>">
						<input id="<?php echo esc_attr( $id ); ?>" type="checkbox" value="<?php echo esc_attr( $value ); ?>" data-poise-team-filter="<?php echo esc_attr( $group ); ?>">
						<span><?php echo esc_html( $label ); ?></span>
					</label>
				<?php endforeach; ?>
			</div>
		</fieldset>
		<?php
	}

	private function render_member_card( $member, $profile_urls ) {
		$topics     = wp_json_encode( array_values( $member['topics'] ) );
		$educations = wp_json_encode( array_values( $member['educationCategories'] ) );
		$relevance  = wp_json_encode( $member['topicRelevance'] ?? array() );
		$profile    = $profile_urls[ $member['id'] ] ?? '';
		?>
		<article class="poise-team__card" data-poise-team-card data-topics="<?php echo esc_attr( $topics ); ?>" data-educations="<?php echo esc_attr( $educations ); ?>" data-topic-relevance="<?php echo esc_attr( $relevance ); ?>">
			<?php if ( $member['image'] ) : ?>
				<img class="poise-team__image" src="<?php echo esc_url( $member['image'] ); ?>" alt="<?php echo esc_attr( $member['name'] ); ?>" loading="lazy">
			<?php else : ?>
				<div class="poise-team__image-fallback" aria-hidden="true"></div>
			<?php endif; ?>

			<div class="poise-team__card-body">
				<h3 class="poise-team__name"><?php echo esc_html( $member['name'] ); ?></h3>
				<?php if ( $member['role'] ) : ?>
					<p class="poise-team__role"><?php echo esc_html( $member['role'] ); ?></p>
				<?php endif; ?>
				<div class="poise-team__description">
					<?php if ( $member['short'] ) : ?>
						<p class="poise-team__short"><?php echo esc_html( $member['short'] ); ?></p>
					<?php endif; ?>
				</div>

				<div class="poise-team__actions">
					<?php if ( $member['video'] ) : ?>
						<button class="poise-team__button poise-team__button--secondary" type="button" data-poise-team-video="<?php echo esc_url( $member['video'] ); ?>"><?php esc_html_e( 'Vorstellung ansehen', 'poise-team' ); ?></button>
					<?php endif; ?>
					<?php if ( $profile ) : ?>
						<a class="poise-team__button poise-team__button--secondary" href="<?php echo esc_url( $profile ); ?>"><?php esc_html_e( 'Mehr erfahren', 'poise-team' ); ?></a>
					<?php endif; ?>
					<?php if ( $member['requestUrl'] ) : ?>
						<a class="poise-team__button poise-team__button--primary" href="<?php echo esc_url( $member['requestUrl'] ); ?>"><?php esc_html_e( 'Anfrage starten', 'poise-team' ); ?></a>
					<?php endif; ?>
				</div>
			</div>
		</article>
		<?php
	}

	/**
	 * Wirksame Themenbezeichnungen: validierte API-Labels (topicLabels aus
	 * Poise Connect) haben Vorrang, die lokale Map dient je Schlüssel als
	 * Fallback. Neue, von der API gelieferte Schlüssel werden angehängt.
	 */
	private function effective_topic_labels( $result ) {
		$labels     = $this->topics;
		$api_labels = ( isset( $result['topic_labels'] ) && is_array( $result['topic_labels'] ) ) ? $result['topic_labels'] : array();

		foreach ( $api_labels as $key => $label ) {
			$labels[ $key ] = $label;
		}

		return $labels;
	}

	private function available_topics( $members, $topic_labels ) {
		$available = array();
		foreach ( $members as $member ) {
			foreach ( $member['topics'] as $topic ) {
				if ( isset( $topic_labels[ $topic ] ) ) {
					$available[ $topic ] = $topic_labels[ $topic ];
				}
			}
		}

		return array_intersect_key( $topic_labels, $available );
	}

	private function available_educations( $members ) {
		$educations = array();
		foreach ( $members as $member ) {
			foreach ( $member['educationCategories'] as $education ) {
				$educations[ $education ] = $education;
			}
		}

		natcasesort( $educations );
		return $educations;
	}

	private function get_profile_urls( $members ) {
		$ids = array_values( array_filter( array_map( static function( $member ) {
			return $member['id'] ?? '';
		}, $members ) ) );

		if ( empty( $ids ) ) {
			return array();
		}

		$posts = get_posts(
			array(
				'post_type'      => 'any',
				'post_status'    => 'publish',
				'posts_per_page' => -1,
				'meta_query'     => array(
					array(
						'key'     => 'poise_coach_id',
						'value'   => $ids,
						'compare' => 'IN',
					),
				),
			)
		);

		$urls = array();
		foreach ( $posts as $post ) {
			$coach_id = (string) get_post_meta( $post->ID, 'poise_coach_id', true );
			if ( $coach_id && ! isset( $urls[ $coach_id ] ) ) {
				$urls[ $coach_id ] = get_permalink( $post );
			}
		}

		return $urls;
	}

	public function register_meta_boxes() {
		$post_types = apply_filters( 'poise_team_meta_box_post_types', get_post_types( array( 'public' => true ), 'names' ) );
		foreach ( $post_types as $post_type ) {
			add_meta_box(
				'poise-team-coach-id',
				__( 'Poise Coach-Verknüpfung', 'poise-team' ),
				array( $this, 'render_meta_box' ),
				$post_type,
				'side',
				'default'
			);
		}
	}

	public function render_meta_box( $post ) {
		wp_nonce_field( 'poise_team_save_coach_id', 'poise_team_coach_id_nonce' );
		$value = get_post_meta( $post->ID, 'poise_coach_id', true );
		?>
		<p><label for="poise_coach_id"><?php esc_html_e( 'Poise Coach-ID', 'poise-team' ); ?></label></p>
		<input class="widefat" id="poise_coach_id" name="poise_coach_id" type="text" value="<?php echo esc_attr( $value ); ?>">
		<p class="description"><?php esc_html_e( 'Die ID muss exakt mit der ID aus der Poise-Team-API übereinstimmen.', 'poise-team' ); ?></p>
		<?php
	}

	public function save_coach_id( $post_id ) {
		if ( ! isset( $_POST['poise_team_coach_id_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['poise_team_coach_id_nonce'] ) ), 'poise_team_save_coach_id' ) ) {
			return;
		}
		if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
			return;
		}
		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}

		$value = isset( $_POST['poise_coach_id'] ) ? sanitize_text_field( wp_unslash( $_POST['poise_coach_id'] ) ) : '';
		if ( '' === $value ) {
			delete_post_meta( $post_id, 'poise_coach_id' );
			return;
		}

		update_post_meta( $post_id, 'poise_coach_id', $value );
	}

	public function handle_clear_cache() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Keine Berechtigung.', 'poise-team' ) );
		}
		check_admin_referer( 'poise_team_clear_cache' );
		$this->api->clear_cache();
		wp_safe_redirect( wp_get_referer() ?: admin_url() );
		exit;
	}

	public function register_tools_page() {
		add_management_page(
			__( 'Poise Team', 'poise-team' ),
			__( 'Poise Team', 'poise-team' ),
			'manage_options',
			'poise-team',
			array( $this, 'render_tools_page' )
		);
	}

	public function render_tools_page() {
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Poise Team', 'poise-team' ); ?></h1>
			<p><?php esc_html_e( 'Leert den kurzfristigen API-Cache. Beim nächsten Shortcode-Aufruf werden aktuelle Poise-Connect-Daten geladen.', 'poise-team' ); ?></p>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="poise_team_clear_cache">
				<?php wp_nonce_field( 'poise_team_clear_cache' ); ?>
				<?php submit_button( __( 'Poise Team Cache leeren', 'poise-team' ), 'secondary', 'submit', false ); ?>
			</form>
		</div>
		<?php
	}
}
