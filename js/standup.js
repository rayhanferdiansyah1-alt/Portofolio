/* Mini Daily Standup — light, local-first interactive board on the home page. */
(() => {
  "use strict";

  const root = document.querySelector("[data-standup]");

  if (!root) {
    return;
  }

  const STORAGE_KEY = "rfm-standup-v1";
  const MAX_PLAN_ITEMS = 8;
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  const dateKey = (date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const todayKey = dateKey(now);

  const DEFAULT_TASKS = [
    {
      id: "task-1",
      title: "Rapikan alur autentikasi dan hak akses",
      meta: "09:00 · Laravel / Auth",
      done: true
    },
    {
      id: "task-2",
      title: "Optimasi query laporan kehadiran",
      meta: "10:30 · MySQL / Query",
      done: false
    },
    {
      id: "task-3",
      title: "Review tampilan responsif dashboard",
      meta: "13:00 · Blade / CSS",
      done: false
    },
    {
      id: "task-4",
      title: "Dokumentasi endpoint dan alur data",
      meta: "15:00 · API / Docs",
      done: false
    }
  ];

  const DEFAULT_BLOCKERS = [
    {
      id: "blocker-1",
      text: "Menunggu data contoh untuk pengujian laporan bulanan.",
      cleared: false
    },
    {
      id: "blocker-2",
      text: "Perlu konfirmasi aturan lembur sebelum finalisasi perhitungan.",
      cleared: false
    }
  ];

  const DEFAULT_PLAN = [
    {
      id: "plan-1",
      time: "16:00",
      text: "Review build dan rapikan catatan rilis."
    },
    {
      id: "plan-2",
      time: "17:00",
      text: "Siapkan ringkasan untuk sesi besok."
    }
  ];

  const cloneItems = (items) => items.map((item) => ({ ...item }));

  const createDefaults = () => ({
    date: todayKey,
    tasks: cloneItems(DEFAULT_TASKS),
    blockers: cloneItems(DEFAULT_BLOCKERS),
    plan: cloneItems(DEFAULT_PLAN)
  });

  const cleanText = (value, maxLength) => {
    if (typeof value !== "string") {
      return "";
    }

    return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
  };

  const normalizeSavedState = (data) => {
    if (
      !data ||
      typeof data !== "object" ||
      data.date !== todayKey ||
      !Array.isArray(data.tasks)
    ) {
      return null;
    }

    const tasks = data.tasks
      .map((task, index) => ({
        id: cleanText(task?.id, 48) || `task-${index + 1}`,
        title: cleanText(task?.title, 120),
        meta: cleanText(task?.meta, 80),
        done: Boolean(task?.done)
      }))
      .filter((task) => task.title);

    if (!tasks.length) {
      return null;
    }

    const blockerSource = Array.isArray(data.blockers)
      ? data.blockers
      : DEFAULT_BLOCKERS;
    const blockers = blockerSource
      .map((blocker, index) => ({
        id: cleanText(blocker?.id, 48) || `blocker-${index + 1}`,
        text: cleanText(blocker?.text, 180),
        cleared: Boolean(blocker?.cleared)
      }))
      .filter((blocker) => blocker.text);

    const planSource = Array.isArray(data.plan) ? data.plan : DEFAULT_PLAN;
    const plan = planSource
      .map((item, index) => ({
        id: cleanText(item?.id, 48) || `plan-${index + 1}`,
        time: cleanText(item?.time, 14) || "Next",
        text: cleanText(item?.text, 140)
      }))
      .filter((item) => item.text)
      .slice(0, MAX_PLAN_ITEMS);

    return { date: todayKey, tasks, blockers, plan };
  };

  const readState = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);

      if (raw) {
        const parsed = normalizeSavedState(JSON.parse(raw));

        if (parsed) {
          return parsed;
        }
      }
    } catch (error) {
      // Private mode or blocked storage: the board still works in memory.
    }

    return createDefaults();
  };

  const elements = {
    tasks: root.querySelector("[data-standup-tasks]"),
    blockers: root.querySelector("[data-standup-blockers]"),
    plan: root.querySelector("[data-standup-plan]"),
    form: root.querySelector("[data-standup-form]"),
    input: root.querySelector("#standupPlanInput"),
    date: root.querySelector("[data-standup-date]"),
    reset: root.querySelector("[data-standup-reset]"),
    status: root.querySelector("[data-standup-status]"),
    blockerBadge: root.querySelector("[data-standup-blocker-badge]"),
    ring: root.querySelector("[data-standup-ring]"),
    percent: root.querySelector("[data-standup-percent]"),
    ratio: root.querySelector("[data-standup-ratio]"),
    meter: root.querySelector("[data-standup-meter]"),
    progressCopy: root.querySelector("[data-standup-progress-copy]"),
    progressNote: root.querySelector("[data-standup-progress-note]"),
    summary: root.querySelector("[data-standup-summary]"),
    saved: root.querySelector("[data-standup-saved]"),
    live: root.querySelector("[data-standup-live]")
  };

  if (
    !elements.tasks ||
    !elements.blockers ||
    !elements.plan ||
    !elements.form ||
    !elements.input
  ) {
    return;
  }

  let state = readState();
  let planSequence = 0;
  let resetArmed = false;
  let resetTimer = null;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);

    if (className) {
      node.className = className;
    }

    if (text !== undefined) {
      node.textContent = text;
    }

    return node;
  };

  const formatDateLabel = () => {
    try {
      return new Intl.DateTimeFormat("id-ID", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric"
      })
        .format(now)
        .replace(/\./g, "");
    } catch (error) {
      return todayKey;
    }
  };

  const formatSavedTime = () => {
    try {
      return new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(new Date());
    } catch (error) {
      return "";
    }
  };

  if (elements.date) {
    elements.date.textContent = formatDateLabel();
    elements.date.setAttribute("datetime", todayKey);
  }

  const announce = (message) => {
    if (!elements.live) {
      return;
    }

    elements.live.textContent = "";
    window.requestAnimationFrame(() => {
      elements.live.textContent = message;
    });
  };

  const restoreFocus = (attribute, id) => {
    const target = Array.from(root.querySelectorAll(`[${attribute}]`)).find(
      (node) => node.getAttribute(attribute) === id
    );

    target?.focus({ preventScroll: true });
  };

  const disarmReset = () => {
    resetArmed = false;
    window.clearTimeout(resetTimer);
    resetTimer = null;

    if (elements.reset) {
      elements.reset.classList.remove("is-confirming");
      elements.reset.textContent = "Reset papan";
    }
  };

  const getSummary = () => {
    const total = state.tasks.length;
    const done = state.tasks.filter((task) => task.done).length;
    const activeBlockers = state.blockers.filter(
      (blocker) => !blocker.cleared
    ).length;

    return {
      total,
      done,
      activeBlockers,
      percent: total ? Math.round((done / total) * 100) : 0
    };
  };

  const renderTasks = () => {
    const fragment = document.createDocumentFragment();

    state.tasks.forEach((task) => {
      const item = make("li", "standup-task");
      const label = make("label");
      const input = document.createElement("input");

      input.type = "checkbox";
      input.checked = task.done;
      input.dataset.taskToggle = task.id;

      const check = make("span", "standup-check");
      check.setAttribute("aria-hidden", "true");

      const body = make("span", "standup-task__body");
      body.append(make("span", "standup-task__title", task.title));

      if (task.meta) {
        body.append(make("span", "standup-task__meta", task.meta));
      }

      label.append(input, check, body);
      item.append(label);
      fragment.append(item);
    });

    elements.tasks.replaceChildren(fragment);
  };

  const renderBlockers = () => {
    const fragment = document.createDocumentFragment();

    if (!state.blockers.length) {
      fragment.append(
        make(
          "li",
          "standup-blocker-empty",
          "Tidak ada hambatan yang tercatat hari ini."
        )
      );
    }

    state.blockers.forEach((blocker) => {
      const item = make(
        "li",
        `standup-blocker${blocker.cleared ? " is-cleared" : ""}`
      );

      const dot = make("span", "standup-blocker__dot");
      dot.setAttribute("aria-hidden", "true");

      const text = make("span", "standup-blocker__text", blocker.text);

      const button = make(
        "button",
        "standup-blocker__toggle",
        blocker.cleared ? "Buka lagi" : "Tandai selesai"
      );

      button.type = "button";
      button.dataset.blockerToggle = blocker.id;
      button.setAttribute("aria-pressed", String(blocker.cleared));
      button.setAttribute(
        "aria-label",
        blocker.cleared
          ? `Buka kembali hambatan: ${blocker.text}`
          : `Tandai hambatan selesai: ${blocker.text}`
      );

      item.append(dot, text, button);
      fragment.append(item);
    });

    elements.blockers.replaceChildren(fragment);
  };

  const renderPlan = () => {
    const fragment = document.createDocumentFragment();

    if (!state.plan.length) {
      fragment.append(
        make(
          "li",
          "standup-plan__empty",
          "Belum ada rencana tambahan. Tambahkan satu langkah kecil untuk setelah ini."
        )
      );
    }

    state.plan.forEach((item) => {
      const row = make("li");
      const time = make("span", "standup-plan__time", item.time);
      const text = make("span", "standup-plan__text", item.text);
      const remove = make("button", "standup-plan__remove", "×");

      remove.type = "button";
      remove.dataset.planRemove = item.id;
      remove.setAttribute("aria-label", `Hapus rencana: ${item.text}`);

      row.append(time, text, remove);
      fragment.append(row);
    });

    elements.plan.replaceChildren(fragment);
  };

  const setProgressCopy = (lead, rest) => {
    if (!elements.progressCopy) {
      return;
    }

    elements.progressCopy.replaceChildren(
      make("strong", "", lead),
      document.createTextNode(` ${rest}`)
    );
  };

  const renderSummary = () => {
    const { total, done, activeBlockers, percent } = getSummary();

    if (elements.ring) {
      elements.ring.style.setProperty("--progress", String(percent));
      elements.ring.classList.toggle("is-complete", total > 0 && done === total);
      elements.ring.setAttribute(
        "aria-label",
        `${percent} persen tugas selesai, ${done} dari ${total} tugas`
      );
    }

    if (elements.percent) {
      elements.percent.textContent = `${percent}%`;
    }

    if (elements.ratio) {
      elements.ratio.textContent = `${done} dari ${total} selesai`;
    }

    if (elements.meter) {
      elements.meter.style.width = `${percent}%`;
    }

    if (elements.status) {
      if (done === 0) {
        elements.status.textContent = "Siap mulai";
        elements.status.dataset.state = "idle";
      } else if (done === total) {
        elements.status.textContent = "Selesai";
        elements.status.dataset.state = "complete";
      } else {
        elements.status.textContent = "Sedang berjalan";
        elements.status.dataset.state = "active";
      }
    }

    if (elements.blockerBadge) {
      elements.blockerBadge.textContent = activeBlockers
        ? `${activeBlockers} aktif`
        : "Bersih";
      elements.blockerBadge.dataset.state = activeBlockers
        ? "warning"
        : "complete";
    }

    if (done === 0) {
      setProgressCopy(
        "Belum ada progres.",
        "Mulai dari satu tugas paling kecil."
      );
    } else if (done === total) {
      setProgressCopy(
        "Semua tugas beres.",
        "Tinjau ulang rencana atau tutup hari dengan tenang."
      );
    } else {
      setProgressCopy(
        `${done} dari ${total} tugas selesai.`,
        "Lanjutkan langkah berikutnya, satu per satu."
      );
    }

    const remaining = total - done;

    if (elements.progressNote) {
      if (remaining === 0 && activeBlockers === 0) {
        elements.progressNote.textContent =
          "Tidak ada tugas atau blocker yang tersisa. Papan bersih.";
      } else if (activeBlockers > 0) {
        elements.progressNote.textContent =
          `${remaining} tugas tersisa dan ${activeBlockers} blocker masih terbuka.`;
      } else {
        elements.progressNote.textContent =
          `${remaining} tugas tersisa, tanpa blocker aktif.`;
      }
    }

    if (elements.summary) {
      elements.summary.textContent =
        `${done}/${total} tugas selesai · ${activeBlockers} blocker aktif`;
    }
  };

  const render = () => {
    renderTasks();
    renderBlockers();
    renderPlan();
    renderSummary();
  };

  const saveState = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      return false;
    }
  };

  const commit = ({
    message = "",
    focusAttribute = "",
    focusId = "",
    focusInput = false
  } = {}) => {
    disarmReset();

    const saved = saveState();
    render();

    if (elements.saved) {
      elements.saved.textContent = saved
        ? `Tersimpan di perangkat ini · ${formatSavedTime()}`
        : "Penyimpanan lokal tidak tersedia — perubahan hilang saat halaman ditutup.";
    }

    if (message) {
      announce(message);
    }

    if (focusInput) {
      elements.input.focus({ preventScroll: true });
    } else if (focusAttribute && focusId) {
      restoreFocus(focusAttribute, focusId);
    }
  };

  elements.tasks.addEventListener("change", (event) => {
    const input = event.target;

    if (!(input instanceof HTMLInputElement) || !input.dataset.taskToggle) {
      return;
    }

    const task = state.tasks.find(
      (item) => item.id === input.dataset.taskToggle
    );

    if (!task) {
      return;
    }

    task.done = input.checked;

    commit({
      message: task.done
        ? `Tugas selesai: ${task.title}`
        : `Tugas dibuka lagi: ${task.title}`,
      focusAttribute: "data-task-toggle",
      focusId: task.id
    });
  });

  elements.blockers.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest("[data-blocker-toggle]");

    if (!button) {
      return;
    }

    const blocker = state.blockers.find(
      (item) => item.id === button.dataset.blockerToggle
    );

    if (!blocker) {
      return;
    }

    blocker.cleared = !blocker.cleared;

    commit({
      message: blocker.cleared
        ? `Hambatan ditandai selesai: ${blocker.text}`
        : `Hambatan dibuka lagi: ${blocker.text}`,
      focusAttribute: "data-blocker-toggle",
      focusId: blocker.id
    });
  });

  elements.plan.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest("[data-plan-remove]");

    if (!button) {
      return;
    }

    const item = state.plan.find(
      (entry) => entry.id === button.dataset.planRemove
    );

    if (!item) {
      return;
    }

    state.plan = state.plan.filter((entry) => entry.id !== item.id);

    commit({
      message: `Rencana dihapus: ${item.text}`,
      focusInput: true
    });
  });

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();

    const raw = elements.input.value.replace(/\s+/g, " ").trim();

    if (!raw) {
      elements.input.setAttribute("aria-invalid", "true");
      announce("Tulis rencana terlebih dahulu sebelum menambahkannya.");
      elements.input.focus();
      return;
    }

    elements.input.removeAttribute("aria-invalid");

    if (state.plan.length >= MAX_PLAN_ITEMS) {
      announce(`Daftar rencana sudah penuh, maksimal ${MAX_PLAN_ITEMS} item.`);
      return;
    }

    let time = "Next";
    let text = raw;
    const timed = raw.match(
      /^([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:[-–—:|·]\s*)?(.+)$/
    );

    if (timed) {
      time = `${timed[1].padStart(2, "0")}:${timed[2]}`;
      text = timed[3].trim();
    }

    if (!text) {
      time = "Next";
      text = raw;
    }

    const item = {
      id: `plan-${Date.now().toString(36)}-${planSequence++}`,
      time,
      text: text.slice(0, 140)
    };

    state.plan.push(item);
    elements.input.value = "";

    commit({
      message: `Rencana ditambahkan: ${item.text}`,
      focusInput: true
    });
  });

  elements.input.addEventListener("input", () => {
    elements.input.removeAttribute("aria-invalid");
  });

  elements.reset?.addEventListener("click", () => {
    if (!resetArmed) {
      resetArmed = true;
      elements.reset.classList.add("is-confirming");
      elements.reset.textContent = "Klik lagi untuk reset";
      announce("Tekan sekali lagi untuk mereset papan ke contoh awal.");
      resetTimer = window.setTimeout(disarmReset, 3500);
      return;
    }

    disarmReset();
    state = createDefaults();

    commit({
      message: "Papan direset ke contoh awal."
    });
  });

  render();

  if (elements.saved) {
    elements.saved.textContent = "Progres tersimpan lokal di perangkat ini.";
  }
})();
