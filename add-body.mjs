#!/usr/bin/env node
/**
 * ハーフマラソン練習アプリ に「体の記録（InBody）」を足すコマンド。2週間ごとに測った結果用紙の写真から数字を読んで入れる。
 *
 *   node add-body.mjs body.json             … 追加（commit + push まで自動）
 *   node add-body.mjs body.json --force     … 同じ日の記録があれば置きかえる
 *   node add-body.mjs --remove 2026-12-20   … その日の記録を消す
 *   node add-body.mjs --list                … 一覧
 *   （--no-push / --no-git も使える）
 *
 * 渡すJSONの形:
 *   { "date": "2026-12-20", "weight": 72.3, "muscle": 53.7, "fatMass": 15.4, "fatPct": 21.3,
 *     "bmi": 23.1, "visceral": 6, "bmr": 1600, "smm": 31.9, "waist": 87.5, "score": 73 }
 *   必須: date・weight・muscle・fatMass・fatPct。ほかは読めたものだけ。
 *   weight=体重 / muscle=筋肉量 / fatMass=体脂肪量 / fatPct=体脂肪率 / bmi / visceral=内臓脂肪レベル
 *   bmr=基礎代謝量 / smm=骨格筋量 / waist=腹囲 / score=InBody点数
 *
 * body.json は公開ページ側にある。年齢・身長・名前は入れない。結果用紙の写真も公開しない（年齢が写っているため）。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = dirname(fileURLToPath(import.meta.url));
const DATA = join(REPO, 'body.json');
const NEED = ['weight', 'muscle', 'fatMass', 'fatPct'];
const OPT = ['bmi', 'visceral', 'bmr', 'smm', 'waist', 'score'];

function fail(m) { console.error('エラー: ' + m); process.exit(1); }
function load() { try { const a = JSON.parse(readFileSync(DATA, 'utf8')); if (!Array.isArray(a)) fail('body.json の形が違います。'); return a; } catch (e) { if (e.code === 'ENOENT') return []; fail('body.json が読めません: ' + e.message); } }
function git(args) { return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
function line(r) { return `${r.date} 体重${r.weight}kg 筋肉量${r.muscle}kg 体脂肪量${r.fatMass}kg 体脂肪率${r.fatPct}%` + (r.visceral != null ? ` 内臓脂肪${r.visceral}` : ''); }

const argv = process.argv.slice(2);
const noPush = argv.includes('--no-push'), noGit = argv.includes('--no-git'), force = argv.includes('--force');
let list = load(), msg;

if (argv.includes('--list')) { list.forEach(r => console.log('  ・' + line(r))); process.exit(0); }

const ri = argv.indexOf('--remove');
if (ri >= 0) {
  const d = argv[ri + 1];
  const hit = list.filter(r => r.date === d);
  if (!hit.length) fail(d + ' の記録はありません。');
  list = list.filter(r => r.date !== d);
  console.log('消しました: ' + line(hit[0]));
  msg = `体の記録を消す: ${d}`;
} else {
  const path = argv.find(a => !a.startsWith('--'));
  if (!path) fail('JSONファイルのパスを渡してください。');
  let x; try { x = JSON.parse(readFileSync(resolve(path), 'utf8')); } catch (e) { fail('JSONとして読めませんでした: ' + e.message); }
  const date = String(x.date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('"date" は 2026-12-20 の形で書いてください。');
  const rec = { date };
  for (const k of NEED) { const v = Number(x[k]); if (!(v > 0)) fail(`"${k}" は必須です。`); rec[k] = v; }
  for (const k of OPT) if (x[k] != null && x[k] !== '') { const v = Number(x[k]); if (isNaN(v)) fail(`"${k}" が数字ではありません。`); rec[k] = v; }
  if (list.some(r => r.date === date)) {
    if (!force) fail(date + ' の記録はもうあります（置きかえるなら --force）。');
    list = list.filter(r => r.date !== date);
  }
  list.push(rec);
  console.log('記録しました: ' + line(rec));
  msg = `体の記録を追加: ${date}`;
}

list.sort((a, b) => a.date.localeCompare(b.date));
writeFileSync(DATA, JSON.stringify(list, null, 2) + '\n', 'utf8');
if (noGit) process.exit(0);
try { git(['add', 'body.json']); git(['commit', '-m', `${msg}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`]); } catch (e) { fail('git commit に失敗しました: ' + (e.stderr || e.message)); }
if (noPush) process.exit(0);
try { git(['push', 'origin', 'HEAD']); console.log('GitHubに反映しました → https://kikukenkogyo.github.io/half-marathon/'); }
catch (e) { console.error('push に失敗しました（コミットは残っています）: ' + (e.stderr || e.message)); process.exit(1); }
