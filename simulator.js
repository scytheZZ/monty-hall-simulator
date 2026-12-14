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
let roundAudio;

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
    ${clickable ? '' : `<span class="sr-only">${index + 1} 号门，</span>`}
    <span class="door-status">${status}</span>
  </${tag}>`;
}

function renderRound() {
  const choosing = round.initial === null;
  const finished = round.final !== null;
  const win = finished && round.final === round.prize;
  play.classList.toggle('is-loss', finished && !win);
  const stage = choosing ? 0 : finished ? 2 : 1;
  const heading = ['先选一扇门', '坚持，还是换门？', win ? '恭喜你，找到了奖品！' : '很遗憾，这局选中了空门...'][stage];
  const openedDoors = count === 3 ? '一扇' : ` ${count - 2} 扇`;
  const detail = [
    `${count} 扇门中只有一扇藏着奖品。`,
    `你选了 ${round.initial + 1} 号门。主持人打开了${openedDoors}空门。`,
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

async function playResultSound(won) {
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return;

  roundAudio ??= new AudioContext();
  if (roundAudio.state !== 'running') await roundAudio.resume();

  const start = roundAudio.currentTime;
  const notes = won ? [659.25, 880, 1046.5] : [440, 349.23, 293.66];
  notes.forEach((frequency, index) => {
    const onset = start + index * (won ? .065 : .095);
    const end = onset + (won ? .17 : .2);
    const tone = roundAudio.createOscillator();
    const envelope = roundAudio.createGain();
    tone.type = 'sine';
    tone.frequency.value = frequency;
    envelope.gain.setValueAtTime(0, onset);
    envelope.gain.linearRampToValueAtTime(won ? .065 : .045, onset + .012);
    envelope.gain.exponentialRampToValueAtTime(.001, end);
    tone.connect(envelope);
    envelope.connect(roundAudio.destination);
    tone.start(onset);
    tone.stop(end);
    tone.onended = () => envelope.disconnect();
  });
}

function celebrateWinningDoor() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const target = play.querySelector('.door-card.is-prize.is-final .door-art');
  if (!target) return;

  const firework = document.createElement('span');
  firework.className = 'door-firework';
  firework.setAttribute('aria-hidden', 'true');

  const ring = document.createElement('i');
  ring.className = 'firework-ring';
  firework.append(ring);

  const colors = ['#edb43c', '#eb7258', '#7258a6', '#2e9277', '#4887b7', '#f289a4'];
  const spread = Math.min(178, Math.max(63, target.clientWidth * .96));
  const ribbons = Array.from({ length: 36 }, (_, index) => {
    const ribbon = document.createElement('i');
    ribbon.style.width = `${4 + index % 4}px`;
    ribbon.style.height = `${8 + (index * 5) % 12}px`;
    ribbon.style.backgroundColor = colors[index % colors.length];
    firework.append(ribbon);
    return ribbon;
  });
  target.append(firework);

  const animations = [ring.animate([
    { transform: 'scale(.25)', opacity: 1 },
    { transform: 'scale(2.3)', opacity: 0 }
  ], { duration: 440, easing: 'ease-out', fill: 'both' })];

  for (const [index, ribbon] of ribbons.entries()) {
    const angle = Math.PI * index / (ribbons.length - 1);
    const distance = spread * (.48 + ((index * 7) % 13) / 21);
    const x = Math.cos(angle) * distance;
    const height = 10 + Math.sin(angle) * distance * .83;
    const spin = (135 + index * 14) * (index % 2 === 0 ? 1 : -1);
    animations.push(ribbon.animate([
      { transform: 'translate(0, 0) rotate(0deg) scale(.35)', opacity: 0, offset: 0 },
      { opacity: 1, offset: .11 },
      { transform: `translate(${x}px, ${-height}px) rotate(${spin * .55}deg)`, opacity: 1, offset: .53 },
      { transform: `translate(${x * 1.32}px, ${42 - height * .24}px) rotate(${spin}deg)`, opacity: 0, offset: 1 }
    ], { duration: 760 + index % 9 * 34, delay: index % 4 * 17, easing: 'cubic-bezier(.2,.57,.47,1)', fill: 'both' }));
  }

  Promise.allSettled(animations.map(animation => animation.finished)).then(() => firework.remove());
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
    if (round.final !== null) {
      const won = round.final === round.prize;
      // Audio availability must not affect the round result.
      playResultSound(won).catch(() => {});
      if (won) celebrateWinningDoor();
    }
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
