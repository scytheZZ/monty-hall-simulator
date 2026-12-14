const play = document.querySelector('#play');
const doorCount = document.querySelector('#door-count');
const batchDoorCount = document.querySelector('#batch-door-count');
const manualStats = document.querySelector('#manual-stats');
const statsSubtitle = document.querySelector('#stats-subtitle');
const statsStatus = document.querySelector('#stats-status');
const resetStats = document.querySelector('#reset-stats');
const batchForm = document.querySelector('#batch-form');
const rounds = document.querySelector('#rounds');
const batchResult = document.querySelector('#batch-result');
const batchSummary = document.querySelector('#batch-summary');
const batchComparison = document.querySelector('#batch-comparison');
const batchDetail = document.querySelector('#batch-detail');
const batchMaps = document.querySelector('#batch-maps');
const maxDetailedRounds = 1000;
const strategies = [['stay', '坚持原选'], ['switch', '换门']];
const formatCount = new Intl.NumberFormat('zh-CN');
const statsByDoorCount = new Map();

let count = 3;
let round;

for (let total = count; total <= 12; total++) {
  doorCount.add(new Option(`${total} 扇门`, total));
}

function randomIndex(length) {
  return Math.floor(Math.random() * length);
}

function rate(wins, plays) {
  return plays ? `${(100 * wins / plays).toFixed(1)}%` : '—';
}

function currentStats() {
  if (!statsByDoorCount.has(count)) {
    statsByDoorCount.set(count, { stay: { wins: 0, plays: 0 }, switch: { wins: 0, plays: 0 } });
  }
  return statsByDoorCount.get(count);
}

function renderStats() {
  const stats = currentStats();
  statsSubtitle.textContent = `当前 ${count} 扇门 · ${stats.stay.plays + stats.switch.plays} 局已完成`;
  manualStats.innerHTML = strategies.map(([key, label], index) => {
    const { wins, plays } = stats[key];
    return `<tr><th scope="row">${label}</th><td>${formatCount.format(wins)} / ${formatCount.format(plays)}</td><td class="stat-rate">${rate(wins, plays)}</td><td>${rate(index === 0 ? 1 : count - 1, count)}</td></tr>`;
  }).join('');
}

function startRound() {
  round = { prize: randomIndex(count), initial: null, alternative: null, final: null };
  renderRound();
}

function selectDoor(index) {
  round.initial = index;
  // If the first choice wins, the host randomly leaves one of the empty doors closed.
  if (index === round.prize) {
    const candidate = randomIndex(count - 1);
    round.alternative = candidate < index ? candidate : candidate + 1;
  } else {
    round.alternative = round.prize;
  }
}

function finishRound(strategy) {
  round.final = strategy === 'stay' ? round.initial : round.alternative;
  const item = currentStats()[strategy];
  item.plays += 1;
  if (round.final === round.prize) item.wins += 1;
  renderStats();
}

function makeDoor(index) {
  const choosing = round.initial === null;
  const finished = round.final !== null;
  const isInitial = index === round.initial;
  const isAlternative = index === round.alternative;
  const isFinal = finished && index === round.final;
  const hostOpened = !choosing && !isInitial && !isAlternative;
  const revealsPrize = finished && index === round.prize;
  const revealed = finished || hostOpened;
  const clickable = choosing || (!finished && (isInitial || isAlternative));
  const variant = revealsPrize ? 'is-prize' : revealed ? 'is-open' : isInitial ? 'is-selected' : '';
  const label = revealsPrize ? '奖品门' : revealed ? (hostOpened ? '主持人已打开' : '空门') : isInitial ? '你的初选' : isAlternative ? '可换到这扇门' : '选择这扇门';
  const status = isFinal ? `最终选择 · ${label}` : label;
  const tag = clickable ? 'button' : 'div';
  const attrs = clickable ? `type="button" data-door="${index}" aria-label="${index + 1} 号门，${status}"` : '';

  return `<${tag} class="door-card ${variant} ${isFinal ? 'is-final' : ''}" ${attrs}>
    <span class="door-art" aria-hidden="true"><span class="door-frame">
      <span class="door-leaf"></span><span class="door-interior">${revealsPrize ? '<i class="gift"></i>' : revealed ? '空' : ''}</span>
      <b class="door-number">${index + 1}</b>
    </span></span>
    <span class="door-label">${index + 1} 号门</span><span class="door-status">${status}</span>
  </${tag}>`;
}

function renderRound() {
  const choosing = round.initial === null;
  const finished = round.final !== null;
  const win = finished && round.final === round.prize;
  const stage = choosing ? 0 : finished ? 2 : 1;
  const heading = ['先选一扇门', '坚持，还是换门？', win ? '你找到了奖品' : '这局选中了空门'][stage];
  const detail = [
    `${count} 扇门中只有一扇藏着奖品。`,
    `你选了 ${round.initial + 1} 号门。主持人打开了 ${count - 2} 扇空门。`,
    `你最终选了 ${round.final + 1} 号门。奖品在 ${round.prize + 1} 号门后。`
  ][stage];
  const actions = choosing ? '' : finished ?
    '<button class="action primary" type="button" data-next>再玩一局 <span aria-hidden="true">↻</span></button>' :
    '<button class="action secondary" type="button" data-choice="stay">坚持原选</button><button class="action primary" type="button" data-choice="switch">换另一扇门 <span aria-hidden="true">→</span></button>';
  const steps = ['初选', '主持人开门', '揭晓结果'].map((step, index) =>
    `<li ${stage === index ? 'aria-current="step"' : ''}><span aria-hidden="true">${index + 1}</span>${step}</li>`
  ).join('');

  play.innerHTML = `<ol class="progress" aria-label="回合进度">${steps}</ol>
    <div class="turn-copy"><h2 id="turn-title" tabindex="-1">${heading}</h2><p>${detail}</p></div>
    <div class="doors" style="--door-columns:${Math.min(count, 6)}">${Array.from({ length: count }, (_, index) => makeDoor(index)).join('')}</div>
    <div class="actions">${actions}</div>`;
}

play.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.hasAttribute('data-next')) {
    startRound();
  } else {
    if (button.dataset.choice) {
      finishRound(button.dataset.choice);
    } else if (round.initial === null) {
      selectDoor(Number(button.dataset.door));
    } else {
      finishRound(Number(button.dataset.door) === round.initial ? 'stay' : 'switch');
    }
    renderRound();
  }
  document.querySelector('#turn-title').focus({ preventScroll: true });
});

doorCount.addEventListener('change', () => {
  count = Number(doorCount.value);
  batchDoorCount.textContent = count;
  startRound();
  renderStats();
});

resetStats.addEventListener('click', () => {
  statsByDoorCount.delete(count);
  renderStats();
  statsStatus.textContent = `已重置 ${count} 扇门的试玩统计。`;
});

function simulateBatch(total) {
  let stayWins = 0;
  const details = total <= maxDetailedRounds ? new Uint8Array(total) : null;
  for (let index = 0; index < total; index++) {
    // With only two closed doors left, exactly one strategy wins on the same initial draw.
    const initial = randomIndex(count);
    const prize = randomIndex(count);
    const stayWon = initial === prize;
    stayWins += Number(stayWon);
    if (details) details[index] = Number(stayWon);
  }
  return { stayWins, details };
}

function drawMap(key, label, details) {
  const icons = Array.from(details, (stayWon, index) => {
    const won = key === 'stay' ? stayWon : !stayWon;
    const description = `第 ${index + 1} 局：${won ? '选中奖品' : '选中空门'}`;
    return `<li class="tile ${won ? 'is-win' : ''}" title="${description}"><span class="sr-only">${description}</span></li>`;
  }).join('');
  return `<section class="map" aria-labelledby="map-${key}">
    <h4 id="map-${key}">${label}</h4>
    <div class="tile-scroll" tabindex="0" role="region" aria-label="${label}的逐局结果">
      <ol class="tiles" role="list">${icons}</ol>
    </div>
  </section>`;
}

batchForm.addEventListener('submit', event => {
  event.preventDefault();
  const total = rounds.valueAsNumber;
  if (!batchForm.reportValidity() || !Number.isInteger(total)) return;

  const { stayWins, details } = simulateBatch(total);
  batchSummary.textContent = `${count} 扇门 · 每种策略 ${formatCount.format(total)} 局`;
  batchComparison.innerHTML = strategies.map(([key, label], index) => {
    const wins = index === 0 ? stayWins : total - stayWins;
    const percentage = rate(wins, total);
    const theoretical = rate(index === 0 ? 1 : count - 1, count);
    return `<div class="series ${key}"><div><strong>${label}</strong><b>${percentage}</b></div>
      <div class="track" aria-hidden="true"><span style="width:${percentage}"></span><i style="left:${theoretical}"></i></div>
      <small>${formatCount.format(wins)} 次获胜 · 理论值 ${theoretical}</small></div>`;
  }).join('');
  batchMaps.innerHTML = details ? strategies.map(([key, label]) => drawMap(key, label, details)).join('') : '';
  batchDetail.hidden = !details;
  batchResult.hidden = false;
  document.querySelector('#batch-result-title').focus({ preventScroll: true });
  batchResult.scrollIntoView({ block: 'nearest' });
});

document.querySelector('#hide-batch').addEventListener('click', () => {
  batchResult.hidden = true;
  batchForm.querySelector('button').focus();
});

startRound();
renderStats();
