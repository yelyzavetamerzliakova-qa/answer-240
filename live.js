
(() => {

  // 01 / Connection

  const URL = "https://dtdmyifbecspltiqskjm.supabase.co";
  const KEY = "sb_publishable_Lj4kMIdjiaUwS_xTqjHxGQ_jo9JcYH8";

  // Change to true ONLY after successful testing.
  const LAUNCH = false;

  if (
    !LAUNCH &&
    !new URLSearchParams(location.search).has("connect")
  ) return;

  const SESSION = LAUNCH
    ? "answer240-live-v1"
    : "answer240-connection-test-v1";

  let count = null;
  let busy = false;

  state = null;
  consent = false;

  try {
    state = JSON.parse(localStorage.getItem(SESSION));
  } catch {}

  save = function () {
    localStorage.setItem(SESSION, JSON.stringify(state));
  };

  async function rpc(name, data = {}) {
    const response = await fetch(
      `${URL}/rest/v1/rpc/${name}`,
      {
        method: "POST",
        headers: {
          "apikey": KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Database connection failed"
      );
    }

    return result;
  }

  // 02 / Live response counter

  function counter() {
    return count === null
      ? "Responses [ unavailable / 240 ]"
      : `Responses [ ${String(count).padStart(3, "0")} / 240 ]`;
  }

  async function refreshCount() {
    try {
      count = await rpc("response_count");

      if (!Number.isInteger(count) || count < 0) {
        count = null;
      }
    } catch (error) {
      count = null;
      console.error(error);
    }

    paint();
  }

  // 03 / The field of answers

  const style = document.createElement("style");

  style.textContent = `
    .description {
      position: relative;
      isolation: isolate;
    }

    .participation-marks {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }

    .participation-mark {
      position: absolute;
      display: block;
      background: #171717;
    }

    .description.full .participation-marks {
      display: none;
    }
  `;

  document.head.appendChild(style);

  function randomFromSeed(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function paint() {
    const intro = document.querySelector(".intro-count");

    if (intro) {
      intro.innerHTML =
        counter() + "<br>Target 15.01.2027";
    }

    const top = document.querySelector(
      ".topbar span:nth-child(2)"
    );

    if (top && top.textContent.includes("Responses")) {
      top.textContent = counter();
    }

    const meta = document.querySelector(".field-meta");

    if (meta) {
      meta.textContent = count === null
        ? "Response count currently unavailable."
        : `${count} of 240 responses collected. Each response is shown as one mark.`;
    }

    const field = document.querySelector(".description");

    if (!field) return;

    field.querySelector(".participation-marks")?.remove();

    const layer = document.createElement("div");
    layer.className = "participation-marks";
    layer.setAttribute("aria-hidden", "true");

    for (let i = 1; i <= (count ?? 0); i++) {
      const mark = document.createElement("span");
      mark.className = "participation-mark";

      const width = 3 + randomFromSeed(i * 7) * 10;
      const height = 5 + randomFromSeed(i * 11) * 16;
      const rotation = randomFromSeed(i * 17) * 180;

      mark.style.left =
        `${randomFromSeed(i * 3) * 97}%`;

      mark.style.top =
        `${randomFromSeed(i * 5) * 97}%`;

      mark.style.width = `${width}px`;
      mark.style.height = `${height}px`;
      mark.style.transform = `rotate(${rotation}deg)`;

      mark.style.borderRadius =
        randomFromSeed(i * 19) > 0.6 ? "50%" : "0";

      layer.appendChild(mark);
    }

    field.appendChild(layer);
  }

  // 04 / Preserve the original website design

  const notice = LAUNCH ? "" : `
    <p class="banner">
      [ Connection test — submissions are saved
      to the database. Research is not open yet. ]
    </p>`;

  const originalHeader = header;

  header = function (
    middle = counter(),
    right = "Target 15.01.2027"
  ) {
    return originalHeader(middle, right)
      .replace(banner, notice);
  };

  const originalHome = home;

  home = function () {
    originalHome();

    const oldBanner = app.querySelector(".banner");

    if (oldBanner) {
      oldBanner.outerHTML = notice;
    }

    const text = app.querySelector(".description");

    if (text) {
      text.innerHTML = text.innerHTML.replace(
        "Participation is voluntary and anonymous.",
        "Participation is voluntary. No names or email addresses are requested."
      );
    }

    paint();
  };

  const originalDraw = draw;

  draw = function () {
    originalDraw();

    const note = app.querySelector(".draw-note");

    if (note) {
      note.innerHTML = `
        <sup>1–12</sup> Twelve versions with different
        word pairs. One is assigned at random among
        the least represented versions. Refreshing
        this page keeps the same assignment.
      `;
    }
  };

  // 05 / Balanced questionnaire assignment

  assign = async function () {
    if (!consent || state || busy) return;

    busy = true;

    const button = document.getElementById("draw-button");
    const status = document.getElementById("draw-status");

    if (button) button.disabled = true;
    if (status) status.textContent = "[ drawing ]";

    try {
      let id = localStorage.getItem(SESSION + "-id");

      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(SESSION + "-id", id);
      }

      const version = await rpc(
        "assign_questionnaire",
        { p_id: id }
      );

      if (!Number.isInteger(version) ||
          version < 1 || version > 12) {
        throw new Error("Invalid questionnaire version");
      }

      state = {
        id,
        version,
        pairs: shuffle(questionnaires[version - 1]),
        index: 0,
        answers: {},
        completed: false
      };

      save();

      if (location.hash === "#draw") draw();

    } catch (error) {
      console.error(error);
      if (button) button.disabled = false;
      if (status) {
        status.textContent =
          "[ Connection failed — please try again ]";
      }
    } finally {
      busy = false;
    }
  };

  // 06 / Review before submission

  review = function () {
    app.innerHTML = `
      ${header(
        "[ 23 / 23 ]",
        "Questionnaire " + pad(state.version)
      )}

      <article class="reading">
        <h1>One last step.</h1>

        <p>You have answered
          ${Object.keys(state.answers).length}
          of 23 word pairs.</p>

        <p>Your answers will be saved under
          a randomly generated participant ID.</p>

        ${LAUNCH ? "" : `
          <p>This is a database connection test.
          This submission must be removed before
          the research begins.</p>
        `}

        <div class="actions">
          <button onclick="previous()">[←] Back</button>

          <button id="submit-live" class="under"
            onclick="submit()">
            [→] Submit
          </button>
        </div>

        <p id="submit-status" class="status"></p>
      </article>

      ${footer()}
    `;
  };

  // 07 / Submit all 23 answers

  submit = async function () {
    if (!state || busy || state.completed) return;

    if (Object.keys(state.answers).length !== 23) {
      return;
    }

    busy = true;

    const button = document.getElementById("submit-live");
    const status = document.getElementById("submit-status");

    if (button) button.disabled = true;
    if (status) status.textContent = "[ saving ]";

    try {
      const result = await rpc(
        "submit_questionnaire",
        {
          p_id: state.id,
          p_answers: state.answers,
          p_order: state.pairs.map(pair => pair.id)
        }
      );

      if (result !== true) {
        throw new Error("Submission not confirmed");
      }

      state.completed = true;
      save();

      location.hash = "done";
      await refreshCount();

    } catch (error) {
      console.error(error);

      if (button) button.disabled = false;

      if (status) {
        status.textContent =
          "[ Submission not confirmed. Please retry. ]";
      }
    } finally {
      busy = false;
    }
  };

  // 08 / Completion page

  done = function () {
    app.innerHTML = `
      ${header()}

      <h1 class="done-title">Thank you.</h1>

      <div class="reading">
        <p>Your answers have been saved.</p>

        <p>You are now one mark
        in the field of answers.</p>

        ${LAUNCH ? "" : `
          <p>Connection test participant ID:</p>
          <p style="font-size:16px;overflow-wrap:anywhere">
            ${state.id}
          </p>
        `}

        <p>
          <a class="under" href="#field">
            [→] See all answers
          </a>
        </p>
      </div>

      ${footer()}
    `;
  };

  // 09 / Participant information

  information = function () {
    app.innerHTML = `
      ${header()}

      <article class="reading">
        <h1>Participant information.</h1>

        <p>This artistic research project explores
        how people perceive relationships
        between different concepts.</p>

        <h2>What will I do?</h2>

        <p>You will rate 23 word pairs on a scale
        from 0 to 10. You may select Unable to judge.
        Some concepts include war and death.
        Estimated duration: 3–5 minutes.</p>

        <h2>Is participation voluntary?</h2>

        <p>Yes. Participation is intended for adults
        aged 18 or older. You can stop at any point
        before submitting your answers.</p>

        <h2>What information is collected?</h2>

        <p>No names or email addresses are requested.
        A randomly generated participant ID,
        questionnaire version, ratings, question order
        and timestamps are stored in the database.</p>

        <p>Your browser stores your assignment and
        answers locally. Hosting and database services
        may also process technical connection logs.</p>

        <h2>How will my answers be used?</h2>

        <p>The responses will be used in a
        mathematical and artistic research project.
        Only the total number of completed
        questionnaires is displayed publicly.</p>

        <h2>Questions</h2>

        <p>Contact the researcher via ${instagram}.</p>

        <p>
          <a class="under" href="#draw">
            [→] Continue to questionnaire
          </a>
        </p>
      </article>

      ${footer()}
    `;
  };

  // 10 / Initialise

  render();
  refreshCount();

  setInterval(refreshCount, 30000);

})();
