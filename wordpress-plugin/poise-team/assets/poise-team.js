(function () {
  "use strict";

  function toYouTubeEmbedUrl(value) {
    try {
      var url = new URL(value);
      var id = "";

      if (url.hostname === "youtu.be") {
        id = url.pathname.split("/").filter(Boolean)[0] || "";
      } else if (url.hostname.endsWith("youtube.com")) {
        id = url.searchParams.get("v") || "";
        if (!id) {
          var parts = url.pathname.split("/").filter(Boolean);
          if (parts[0] === "shorts" || parts[0] === "embed") {
            id = parts[1] || "";
          }
        }
      }

      if (!/^[A-Za-z0-9_-]{6,}$/.test(id)) {
        return "";
      }

      return "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?autoplay=1";
    } catch (error) {
      return "";
    }
  }

  function parseList(value) {
    try {
      var parsed = JSON.parse(value || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function selectedValues(root, group) {
    return Array.prototype.slice.call(
      root.querySelectorAll('[data-poise-team-filter="' + group + '"]:checked')
    ).map(function (input) {
      return input.value;
    });
  }

  function hasIntersection(values, selected) {
    return selected.length === 0 || selected.some(function (value) {
      return values.indexOf(value) !== -1;
    });
  }

  function relevanceScore(card, topics) {
    var relevance = {};

    try {
      relevance = JSON.parse(card.getAttribute("data-topic-relevance") || "{}");
    } catch (error) {
      relevance = {};
    }

    return topics.reduce(function (highest, topic) {
      var score = Number(relevance[topic]);
      return Number.isFinite(score) ? Math.max(highest, score) : highest;
    }, 0);
  }

  function setupDirectory(root) {
    var cards = Array.prototype.slice.call(root.querySelectorAll("[data-poise-team-card]"));
    var count = root.querySelector("[data-poise-team-count]");
    var countLabel = root.querySelector("[data-poise-team-count-label]");
    var empty = root.querySelector("[data-poise-team-empty]");
    var resetButtons = Array.prototype.slice.call(root.querySelectorAll("[data-poise-team-reset]"));
    var modal = root.querySelector("[data-poise-team-modal]");
    var frame = root.querySelector("[data-poise-team-video-frame]");
    var dialog = modal ? modal.querySelector(".poise-team__modal-dialog") : null;
    var lastFocusedElement = null;

    function applyFilters() {
      var topics = selectedValues(root, "topics");
      var educations = selectedValues(root, "educations");
      var visible = 0;

      var matchedCards = [];

      cards.forEach(function (card, index) {
        var cardTopics = parseList(card.getAttribute("data-topics"));
        var cardEducations = parseList(card.getAttribute("data-educations"));
        var matches = hasIntersection(cardTopics, topics) && hasIntersection(cardEducations, educations);

        card.hidden = !matches;
        if (matches) {
          matchedCards.push({ card: card, index: index });
          visible += 1;
        }
      });

      if (topics.length > 0) {
        matchedCards.sort(function (left, right) {
          var scoreDifference = relevanceScore(right.card, topics) - relevanceScore(left.card, topics);
          return scoreDifference || left.index - right.index;
        });
      }

      var orderedCards = matchedCards.map(function (item) { return item.card; });
      cards.forEach(function (card) {
        if (orderedCards.indexOf(card) === -1) {
          orderedCards.push(card);
        }
      });
      orderedCards.forEach(function (card) {
        card.parentNode.appendChild(card);
      });

      if (count) {
        count.textContent = String(visible);
      }
      if (countLabel) {
        countLabel.textContent = visible === 1 ? "Coach" : "Coaches";
      }
      if (empty) {
        empty.hidden = visible !== 0;
      }

      var hasFilters = topics.length > 0 || educations.length > 0;
      resetButtons.forEach(function (button) {
        button.disabled = !hasFilters;
      });
    }

    function resetFilters() {
      Array.prototype.slice.call(root.querySelectorAll("[data-poise-team-filter]")).forEach(function (input) {
        input.checked = false;
      });
      applyFilters();
    }

    function closeModal() {
      if (!modal || modal.hidden) {
        return;
      }

      frame.textContent = "";
      modal.hidden = true;
      document.body.classList.remove("poise-team-modal-open");
      if (lastFocusedElement) {
        lastFocusedElement.focus();
      }
    }

    function openModal(videoUrl, trigger) {
      var embedUrl = toYouTubeEmbedUrl(videoUrl);
      if (!embedUrl || !modal || !frame) {
        return;
      }

      lastFocusedElement = trigger;
      var iframe = document.createElement("iframe");
      iframe.src = embedUrl;
      iframe.title = "Vorstellungsvideo";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      iframe.allowFullscreen = true;
      frame.textContent = "";
      frame.appendChild(iframe);
      modal.hidden = false;
      document.body.classList.add("poise-team-modal-open");
      if (dialog) {
        dialog.focus();
      }
    }

    root.addEventListener("change", function (event) {
      if (event.target.matches("[data-poise-team-filter]")) {
        applyFilters();
      }
    });

    resetButtons.forEach(function (button) {
      button.addEventListener("click", resetFilters);
    });

    root.addEventListener("click", function (event) {
      var videoButton = event.target.closest("[data-poise-team-video]");
      if (videoButton) {
        openModal(videoButton.getAttribute("data-poise-team-video"), videoButton);
      }

      if (event.target.closest("[data-poise-team-modal-close]")) {
        closeModal();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeModal();
      }
    });

    applyFilters();
  }

  function initialize() {
    Array.prototype.slice.call(document.querySelectorAll(".poise-team")).forEach(setupDirectory);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
}());
