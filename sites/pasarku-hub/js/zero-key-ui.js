// Wires the zero-key deterministic demo into the hub page.
//
// The visitor types (or keeps) one shopping message, clicks "Jalankan demo
// tanpa key", watches each step appear in the list, then clicks "Setuju &
// buat pesanan" to place the order. Nothing runs before the visitor clicks:
// the button is the consent for this local demo, and the confirm button is
// the consent for the irreversible order — the same shape as the assistant's
// consent card + confirmation dialog, without a model in between.
//
// ?demo=zero-key in the URL runs the demo and confirms it on load. That mode
// exists only so the demo can be screen-recorded in one take; the page says
// so on screen while it runs.
import { App } from "./app.js";
import { confirmZeroKeyOrder, runZeroKeyOrder } from "./zero-key.js";

export const ZERO_KEY_DEFAULT_MESSAGE =
  "Belanja mingguan: 2 kg wortel, 1 kg tomat, 2 loaf roti tawar putih, antar ke Jl. Samarinda No. 5 jam 4 sore, atas nama Budi Santoso.";

/**
 * Render one demo step as a list item.
 *
 * :param list: The <ol> that shows the steps.
 * :param doc: The page document.
 * :param entry: {step, label, ms, ok, detail}.
 */
function renderStep(list, doc, entry) {
  const item = doc.createElement("li");
  item.textContent = `Langkah ${entry.step}: ${entry.label} — ${entry.ok ? "berhasil" : "gagal"} (${entry.ms} md)${entry.detail ? ` — ${entry.detail}` : ""}`;
  list.append(item);
}

/**
 * Start the zero-key demo UI on the hub page.
 *
 * :param doc: The page document (defaults to the global document).
 * :return: The controls, for tests and for the autostart below.
 */
export function startZeroKeyDemo(doc = document) {
  const runButton = doc.getElementById("zero-key-run");
  const messageInput = doc.getElementById("zero-key-message");
  const stepsList = doc.getElementById("zero-key-steps");
  const summaryBox = doc.getElementById("zero-key-summary");
  const summaryText = doc.getElementById("zero-key-summary-text");
  const confirmButton = doc.getElementById("zero-key-confirm");
  const status = doc.getElementById("zero-key-status");
  let pending = null;

  // Pacing between streamed steps. The computation itself is deterministic
  // and instant; the pause only lets the visitor follow each step as it
  // appears, instead of receiving a static numbered list all at once.
  const STEP_PAUSE_MS = 400;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const run = async (autoConfirm) => {
    stepsList.replaceChildren();
    summaryBox.hidden = true;
    pending = null;
    runButton.disabled = true;
    status.textContent = "Menjalankan demo tanpa key…";
    const result = runZeroKeyOrder(App.page, { message: messageInput.value });
    // Stream the steps live, one at a time, with the real per-step time
    // each step measured — not a static list dumped in one go.
    for (const entry of result.steps) {
      renderStep(stepsList, doc, entry);
      status.textContent = `Langkah ${entry.step}/${result.steps.length}: ${entry.label} — ${entry.ok ? "berhasil" : "gagal"}.`;
      await sleep(STEP_PAUSE_MS);
    }
    runButton.disabled = false;
    if (!result.ok) {
      status.textContent = `Demo berhenti: ${result.reason}`;
      return result;
    }
    pending = result.summary;
    const lines = [
      ...result.summary.produce.map((line) => `${line.quantity} x ${line.name} — ${line.lineTotalText}`),
      ...result.summary.bakery.map((line) => `${line.quantity} x ${line.name} — ${line.lineTotalText}`),
    ];
    summaryText.textContent =
      `${lines.join("; ")}. Belanja ${result.summary.goodsTotalText} + ongkir ${result.summary.delivery.feeText} = ${result.summary.grandTotalText}. ` +
      `Atas nama ${result.summary.name}, ${result.summary.address}, jam ${result.summary.deliveryTime} WIB. ` +
      `Total ${result.ms} md dari pesan ke ringkasan, tanpa key dan tanpa panggilan model.`;
    summaryBox.hidden = false;
    status.textContent = "Ringkasan siap. Periksa, lalu klik “Setuju & buat pesanan” bila benar.";
    if (autoConfirm) {
      status.textContent += " (Mode rekaman ?demo=zero-key: pesanan dikonfirmasi otomatis.)";
      confirm();
    }
    return result;
  };

  const confirm = () => {
    if (!pending) {
      return;
    }
    const result = confirmZeroKeyOrder(App.page, pending);
    if (result.ok) {
      // M-2 (QA E12): the last step must not still say it waits for
      // approval once the receipt exists. Rewrite it to the outcome.
      const lastStep = stepsList.lastElementChild;
      if (lastStep) {
        lastStep.textContent =
          `Langkah ${stepsList.children.length}: Pesanan ${result.receipt.code} berhasil dibuat — total bayar ${result.receipt.grandTotalText}. Keranjang dikosongkan setelah pesanan dibuat.`;
      }
      status.textContent = `Pesanan ${result.receipt.code} berhasil dibuat. Total bayar ${result.receipt.grandTotalText}.`;
      summaryBox.hidden = true;
      pending = null;
    } else {
      status.textContent = `Pesanan ditolak: ${result.reason}`;
    }
    return result;
  };

  runButton.addEventListener("click", () => run(false));
  confirmButton.addEventListener("click", confirm);
  return { run, confirm };
}

const controls = startZeroKeyDemo(document);
if (new URLSearchParams(window.location.search).get("demo") === "zero-key") {
  document.getElementById("zero-key-message").value = ZERO_KEY_DEFAULT_MESSAGE;
  controls.run(true);
}
