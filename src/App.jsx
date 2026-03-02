import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as Tone from "tone";

const DIGITS = {
  "π": "31415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679821480865132823066470938446095505822317253594081284811174502841027019385211055596446229489549303819644288109756659334461284756482337867831652712019091456485669234603486104543266482133936072602491412737245870066063155881748815209209628292540917153643678925903600113305305488204665213841469519415116094330572703657595919530921861173819326117931051185480744623799627495673518857527248912279381830119491",
  "e": "27182818284590452353602874713526624977572470936999595749669676277240766303535475945713821785251664274274663919320030599218174135966290435729003342952605956307381323286279434907632338298807531952510190115738341879307021540891499348841675092447614606680822648001684774118537423454424371075390777449920695517027618386062613313845830007520449338265602976067371132007093287091274437470472306969772093101416928368190255151086574637721112523897844250569536967707854499699679468644549059879316368892300987931277361",
  "φ": "16180339887498948482045868343656381177203091798057628621354486227052604628189024497072072041893911374847540880753868917521266338622235369317931800607667263544333890865959395829056383226613199282902678806752087668925017116962070322210432162695486262963136144381497587012203408058879544547492461856953648644492410443207713449470495658467885098743394422125448770664780915884607499887124007652170575179788341662562494075890697040002812104276217711177780531531714101170466659914669798731761",
  "√2": "14142135623730950488016887242096980785696718753769480731766797379907324784621070388503875343276415727350138462309122970249248360558507372126441214970999358314132226659275055927557999505011527820605714701095599716059702745345968620147285174186408891986095523292304843087143214508397626036279952514079896872533965463318088296406206152583523950547457502877599617298355752203375318570113543746034084988471603868999706990048150305440277903164542478230684929369186215805784631115966687130130156",
};
const SRCS = ["π", "e", "φ", "√2"];
const SCALES = {
  chromatic: [0,1,2,3,4,5,6,7,8,9,10,11], major: [0,2,4,5,7,9,11],
  minor: [0,2,3,5,7,8,10], pentatonic: [0,2,4,7,9], blues: [0,3,5,6,7,10],
  dorian: [0,2,3,5,7,9,10], wholetone: [0,2,4,6,8,10],
  japanese: [0,1,5,7,8], arabic: [0,2,3,6,7,8,11],
};
const MAP_MODES = ["direct", "pairs", "intervals", "modular"];
const MAP_DESC = { direct: "Each digit maps directly to a scale degree", pairs: "Two consecutive digits control note + octave offset", intervals: "Difference between consecutive digits creates the interval", modular: "Digit mod scale length determines the degree" };
const RHY_MODES = ["fixed", "digitTempo", "rests"];
const RHY_DESC = { fixed: "Equal duration for every note", digitTempo: "Digit value controls note length", rests: "0s and 5s become silent rests" };
const WAVES = ["sine", "triangle", "sawtooth", "square"];
const N12 = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const TCOLORS = ["#d4943c", "#4dd8c8", "#d85a6e", "#9b7eef"];
const TNAMES = ["Track 1", "Track 2", "Track 3", "Track 4"];

const P = { bg: "#07070b", sf: "#0d0d15", sfh: "#131320", bd: "#1c1c2e", bdh: "#2c2c46", gold: "#d4943c", goldD: "#d4943c44", goldG: "#d4943c1a", teal: "#4dd8c8", tealD: "#4dd8c830", rose: "#d85a6e", violet: "#9b7eef", tx: "#d0d0e0", txd: "#7878a0", txm: "#484860" };

function Knob({ label, value, min, max, step = 0.01, onChange, color = P.gold, unit = "" }) {
  const pct = ((value - min) / (max - min)) * 100, ang = -135 + (pct / 100) * 270;
  const disp = step >= 1 ? Math.round(value) : value.toFixed(step < 0.1 ? 2 : 1);
  const onDown = (e) => { e.preventDefault(); const sY = e.clientY, sV = value;
    const onM = (ev) => { onChange(Math.round(Math.min(max, Math.max(min, sV + ((sY - ev.clientY) / 130) * (max - min))) / step) * step); };
    const onU = () => { window.removeEventListener("pointermove", onM); window.removeEventListener("pointerup", onU); };
    window.addEventListener("pointermove", onM); window.addEventListener("pointerup", onU); };
  return (<div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, userSelect: "none" }}>
    <div onPointerDown={onDown} style={{ width: 42, height: 42, borderRadius: "50%", cursor: "ns-resize", background: `conic-gradient(from 225deg, ${color} 0deg, ${color} ${(pct / 100) * 270}deg, ${P.bd} ${(pct / 100) * 270}deg, ${P.bd} 270deg, transparent 270deg)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 32, height: 32, borderRadius: "50%", background: P.sf, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 2, height: 10, background: color, position: "absolute", top: 4, borderRadius: 1, transform: `rotate(${ang}deg)`, transformOrigin: "bottom center" }} /></div></div>
    <span style={{ fontSize: 7, color: P.txd, fontFamily: "monospace" }}>{disp}{unit}</span>
    <span style={{ fontSize: 6, color: P.txm, textTransform: "uppercase", letterSpacing: 1, fontFamily: "monospace", fontWeight: 700 }}>{label}</span></div>);
}
function Tog({ label, active, onChange, color = P.gold }) { return (
  <div onClick={() => onChange(!active)} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", userSelect: "none", padding: "2px 0" }}>
    <div style={{ width: 26, height: 13, borderRadius: 7, position: "relative", background: active ? color + "55" : P.bd, border: `1px solid ${active ? color : P.bdh}`, transition: "all 0.2s" }}>
      <div style={{ width: 9, height: 9, borderRadius: "50%", background: active ? color : P.txm, position: "absolute", top: 1, left: active ? 14 : 1, transition: "all 0.2s" }} /></div>
    <span style={{ fontSize: 8, color: active ? P.tx : P.txm, textTransform: "uppercase", letterSpacing: 0.6, fontFamily: "monospace", fontWeight: 500 }}>{label}</span></div>); }
function Chip({ label, active, onClick, color = P.gold }) { return <button onClick={onClick} style={{ padding: "3px 8px", borderRadius: 3, border: `1px solid ${active ? color : P.bd}`, background: active ? color + "20" : "transparent", color: active ? color : P.txd, fontSize: 8, fontFamily: "monospace", cursor: "pointer", fontWeight: active ? 700 : 400 }}>{label}</button>; }
function Box({ title, children, color = P.gold, style = {} }) { return (<div style={{ background: P.sf, border: `1px solid ${P.bd}`, borderRadius: 8, padding: "10px 12px", position: "relative", ...style }}>
  <div style={{ position: "absolute", top: -1, left: 12, right: 12, height: 1, background: `linear-gradient(90deg, transparent, ${color}55, transparent)` }} /><div style={{ fontSize: 8, color, textTransform: "uppercase", letterSpacing: 2, marginBottom: 8, fontFamily: "monospace", fontWeight: 700 }}>{title}</div>{children}</div>); }

function DigitViz({ digits, idx, color }) { const s = Math.max(0, idx - 15), vis = digits.slice(s, s + 40);
  return (<div style={{ fontFamily: "monospace", fontSize: 10, lineHeight: 1.6, letterSpacing: 1.4, padding: "4px 8px", background: P.bg, borderRadius: 4, border: `1px solid ${P.bd}`, overflow: "hidden", wordBreak: "break-all", minHeight: 32 }}>
    {vis.split("").map((d, i) => { const gi = s + i, cur = gi === idx, done = gi < idx;
      return <span key={gi} style={{ color: cur ? "#fff" : done ? color + "44" : color + "77", fontWeight: cur ? 900 : 400, background: cur ? color + "33" : "transparent", borderRadius: cur ? 2 : 0, padding: cur ? "0 2px" : 0, textShadow: cur ? `0 0 5px ${color}` : "none" }}>{d}</span>; })}</div>); }

function WaveCanvas({ analyser }) { const ref = useRef(null), anim = useRef(null);
  useEffect(() => { const c = ref.current; if (!c) return; const ctx = c.getContext("2d");
    const draw = () => { const w = c.width, h = c.height; ctx.fillStyle = P.bg + "dd"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = P.bd + "44"; ctx.lineWidth = 0.5; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, (h / 4) * i); ctx.lineTo(w, (h / 4) * i); ctx.stroke(); }
      if (analyser) { try { const data = analyser.getValue(); ctx.beginPath(); ctx.strokeStyle = P.gold; ctx.lineWidth = 2; ctx.shadowColor = P.gold; ctx.shadowBlur = 6;
        for (let i = 0; i < data.length; i++) { const x = (i / data.length) * w, y = (1 - data[i]) * h / 2; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.strokeStyle = P.teal + "33"; ctx.lineWidth = 1; for (let i = 0; i < data.length; i++) { const x = (i / data.length) * w, y = h - (1 - data[i]) * h / 2; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); } catch (e) {} }
      anim.current = requestAnimationFrame(draw); }; draw(); return () => cancelAnimationFrame(anim.current); }, [analyser]);
  return <canvas ref={ref} width={600} height={80} style={{ width: "100%", height: 60, borderRadius: 6, border: `1px solid ${P.bd}` }} />; }

const mkTrack = (src = "π", octOff = 0, wav = "triangle") => ({ src, octOff, wav, playing: false, idx: 0, played: 0, muted: false, custom: "" });

export default function App() {
  const analyserRef = useRef(null), reverbRef = useRef(null), delayRef = useRef(null), distRef = useRef(null), filterRef = useRef(null), chorusRef = useRef(null);
  const synthsRef = useRef([null, null, null, null]);
  const timersRef = useRef([null, null, null, null]);
  const idxsRef = useRef([0, 0, 0, 0]);

  const [ready, setReady] = useState(false);
  const [tracks, setTracks] = useState([mkTrack("π", 0, "triangle"), mkTrack("e", 1, "sine"), mkTrack("φ", -1, "sawtooth"), mkTrack("√2", 0, "square")]);
  const [numTracks, setNumTracks] = useState(2);

  const [mapMode, setMapMode] = useState("direct"), [rhyMode, setRhyMode] = useState("fixed"), [scale, setScale] = useState("pentatonic"), [root, setRoot] = useState("C"), [baseOct, setBaseOct] = useState(4), [spd, setSpd] = useState(200), [vol, setVol] = useState(-12);
  const [atk, setAtk] = useState(0.02), [dec, setDec] = useState(0.2), [sus, setSus] = useState(0.5), [rel, setRel] = useState(0.4);
  const [rvOn, setRvOn] = useState(true), [rvDec, setRvDec] = useState(2), [rvWet, setRvWet] = useState(0.25);
  const [dlOn, setDlOn] = useState(false), [dlTm, setDlTm] = useState(0.2), [dlFb, setDlFb] = useState(0.25), [dlWet, setDlWet] = useState(0.2);
  const [dsOn, setDsOn] = useState(false), [dsAmt, setDsAmt] = useState(0.3);
  const [flOn, setFlOn] = useState(true), [flFq, setFlFq] = useState(3000), [flRs, setFlRs] = useState(1);
  const [chOn, setChOn] = useState(false);

  // Agent state
  const [aiProvider, setAiProvider] = useState(""); // "claude" | "openai" | "gemini"
  const [aiKey, setAiKey] = useState("");
  const [aiConfigOpen, setAiConfigOpen] = useState(false);
  const [agOpen, setAgOpen] = useState(false);
  const [agMsgs, setAgMsgs] = useState([]);
  const [agIn, setAgIn] = useState("");
  const [agLoad, setAgLoad] = useState(false);
  const aiActive = aiProvider && aiKey.length > 10;

  const setTrack = (ti, patch) => setTracks(prev => prev.map((t, i) => i === ti ? { ...t, ...(typeof patch === "function" ? patch(t) : patch) } : t));
  const getDigits = (t) => t.src === "custom" ? t.custom.replace(/[^0-9]/g, "") : DIGITS[t.src] || "";

  const toNote = useCallback((digits, idx, octOff) => {
    if (idx >= digits.length) return null; const sc = SCALES[scale], sl = sc.length, ri = N12.indexOf(root), d = parseInt(digits[idx]); if (isNaN(d)) return null;
    let semi, o; const oct = baseOct + octOff;
    if (mapMode === "direct") { semi = sc[d % sl]; o = oct + Math.floor(d / sl); }
    else if (mapMode === "pairs") { const d2 = idx + 1 < digits.length ? parseInt(digits[idx + 1]) : 0; semi = sc[d % sl]; o = oct + (d2 % 3) - 1; }
    else if (mapMode === "intervals") { const prev = idx > 0 ? parseInt(digits[idx - 1]) : 5; const diff = d - prev; semi = sc[Math.abs(diff) % sl]; o = oct + (diff > 0 ? 1 : diff < 0 ? -1 : 0); }
    else { semi = sc[d % sl]; o = oct; }
    const ni = (ri + semi) % 12; o = Math.max(2, Math.min(6, o + Math.floor((ri + semi) / 12))); return N12[ni] + o;
  }, [scale, root, baseOct, mapMode]);

  const getDur = useCallback((digits, idx) => { const d = parseInt(digits[idx]) || 0; return rhyMode === "digitTempo" ? spd * (0.5 + (d / 9) * 1.5) : spd; }, [rhyMode, spd]);
  const isRest = useCallback((digits, idx) => rhyMode === "rests" && (parseInt(digits[idx]) === 0 || parseInt(digits[idx]) === 5), [rhyMode]);

  const initAudio = async () => {
    if (ready) return;
    await Tone.start();
    analyserRef.current = new Tone.Analyser("waveform", 256);
    reverbRef.current = new Tone.Reverb({ decay: rvDec, wet: rvWet });
    delayRef.current = new Tone.FeedbackDelay({ delayTime: dlTm, feedback: dlFb, wet: 0 });
    distRef.current = new Tone.Distortion({ distortion: dsAmt, wet: 0 });
    filterRef.current = new Tone.Filter({ frequency: flFq, Q: flRs, type: "lowpass" });
    chorusRef.current = new Tone.Chorus({ frequency: 1.5, depth: 0.4, wet: 0 }).start();
    for (let i = 0; i < 4; i++) {
      synthsRef.current[i] = new Tone.PolySynth(Tone.Synth, { oscillator: { type: tracks[i].wav }, envelope: { attack: atk, decay: dec, sustain: sus, release: rel }, volume: vol });
      synthsRef.current[i].chain(filterRef.current, chorusRef.current, distRef.current, delayRef.current, reverbRef.current, analyserRef.current, Tone.getDestination());
    }
    await reverbRef.current.generate();
    setReady(true);
  };

  useEffect(() => { synthsRef.current.forEach((s, i) => { if (s) try { s.set({ oscillator: { type: tracks[i].wav }, envelope: { attack: atk, decay: dec, sustain: sus, release: rel }, volume: vol }); } catch (e) {} }); }, [tracks, atk, dec, sus, rel, vol]);
  useEffect(() => { if (reverbRef.current) reverbRef.current.wet.value = rvOn ? rvWet : 0; }, [rvOn, rvWet]);
  useEffect(() => { if (delayRef.current) { delayRef.current.wet.value = dlOn ? dlWet : 0; delayRef.current.delayTime.value = dlTm; delayRef.current.feedback.value = dlFb; } }, [dlOn, dlTm, dlFb, dlWet]);
  useEffect(() => { if (distRef.current) { distRef.current.wet.value = dsOn ? 1 : 0; distRef.current.distortion = dsAmt; } }, [dsOn, dsAmt]);
  useEffect(() => { if (filterRef.current) { filterRef.current.frequency.value = flOn ? flFq : 20000; filterRef.current.Q.value = flRs; } }, [flOn, flFq, flRs]);
  useEffect(() => { if (chorusRef.current) chorusRef.current.wet.value = chOn ? 0.5 : 0; }, [chOn]);

  useEffect(() => {
    tracks.forEach((t, ti) => { clearTimeout(timersRef.current[ti]);
      if (!t.playing || !ready || t.muted) return;
      const digits = getDigits(t); if (!digits.length) return;
      let idx = idxsRef.current[ti];
      const tick = () => { if (idx >= digits.length) { setTrack(ti, { playing: false }); return; }
        if (!isRest(digits, idx)) { const n = toNote(digits, idx, t.octOff); if (n && synthsRef.current[ti]) try { synthsRef.current[ti].triggerAttackRelease(n, Math.max(0.05, getDur(digits, idx) / 1000 * 0.7)); } catch (e) {} }
        idxsRef.current[ti] = idx; setTrack(ti, prev => ({ idx, played: prev.played + 1 }));
        const step = mapMode === "pairs" ? 2 : 1; idx += step; idxsRef.current[ti] = idx;
        timersRef.current[ti] = setTimeout(tick, getDur(digits, idx - step)); }; tick(); });
    return () => timersRef.current.forEach(t => clearTimeout(t));
  }, [tracks.map(t => t.playing + "" + t.muted).join(","), ready]);

  const playTrack = async (ti) => { if (!ready) await initAudio(); setTrack(ti, { playing: true }); };
  const pauseTrack = (ti) => { clearTimeout(timersRef.current[ti]); setTrack(ti, { playing: false }); };
  const resetTrack = (ti) => { clearTimeout(timersRef.current[ti]); idxsRef.current[ti] = 0; setTrack(ti, { playing: false, idx: 0, played: 0 }); };
  const toggleMute = (ti) => setTrack(ti, t => ({ muted: !t.muted }));
  const playAll = async () => { if (!ready) await initAudio(); setTracks(prev => prev.map((t, i) => i < numTracks ? { ...t, playing: true } : t)); };
  const pauseAll = () => { timersRef.current.forEach(t => clearTimeout(t)); setTracks(prev => prev.map(t => ({ ...t, playing: false }))); };
  const resetAll = () => { timersRef.current.forEach(t => clearTimeout(t)); idxsRef.current = [0, 0, 0, 0]; setTracks(prev => prev.map(t => ({ ...t, playing: false, idx: 0, played: 0 }))); };
  const anyPlaying = tracks.some(t => t.playing);

  const PRESETS = {
    Ambient: { scale: "pentatonic", spd: 300, atk: 0.3, dec: 0.4, sus: 0.6, rel: 1.5, rvOn: true, rvDec: 5, rvWet: 0.5, dlOn: true, dlTm: 0.4, dlFb: 0.4, dlWet: 0.3, flOn: true, flFq: 2000, dsOn: false, chOn: true },
    Chaos: { scale: "chromatic", spd: 80, atk: 0.001, dec: 0.1, sus: 0.3, rel: 0.1, rvOn: false, dlOn: true, dlTm: 0.1, dlFb: 0.6, dlWet: 0.4, flOn: true, flFq: 5000, flRs: 8, dsOn: true, dsAmt: 0.6, chOn: false },
    Zen: { scale: "japanese", spd: 400, atk: 0.5, dec: 0.3, sus: 0.7, rel: 2, rvOn: true, rvDec: 8, rvWet: 0.6, dlOn: false, dsOn: false, flOn: true, flFq: 1500, chOn: true, root: "D", rhyMode: "rests" },
    Arcade: { scale: "major", spd: 120, atk: 0.001, dec: 0.15, sus: 0.2, rel: 0.1, rvOn: false, dlOn: false, flOn: false, dsOn: false, chOn: false },
    Arabic: { scale: "arabic", spd: 220, atk: 0.05, dec: 0.3, sus: 0.5, rel: 0.8, rvOn: true, rvDec: 3, rvWet: 0.35, dlOn: true, dlTm: 0.3, dlFb: 0.3, dlWet: 0.2, flOn: true, flFq: 4000, dsOn: false, chOn: false, root: "D" },
  };
  const applyAdj = (a) => {
    if (a.mapMode && MAP_MODES.includes(a.mapMode)) setMapMode(a.mapMode);
    if (a.rhyMode && RHY_MODES.includes(a.rhyMode)) setRhyMode(a.rhyMode);
    if (a.scale && SCALES[a.scale]) setScale(a.scale);
    if (a.root && N12.includes(a.root)) setRoot(a.root);
    if (a.baseOct != null) setBaseOct(Math.max(2, Math.min(6, a.baseOct)));
    if (a.spd != null) setSpd(Math.max(50, Math.min(500, a.spd)));
    if (a.atk != null) setAtk(a.atk); if (a.dec != null) setDec(a.dec);
    if (a.sus != null) setSus(a.sus); if (a.rel != null) setRel(a.rel);
    if (a.vol != null) setVol(a.vol);
    if (a.rvOn != null) setRvOn(a.rvOn); if (a.rvDec != null) setRvDec(a.rvDec); if (a.rvWet != null) setRvWet(a.rvWet);
    if (a.dlOn != null) setDlOn(a.dlOn); if (a.dlTm != null) setDlTm(a.dlTm); if (a.dlFb != null) setDlFb(a.dlFb); if (a.dlWet != null) setDlWet(a.dlWet);
    if (a.dsOn != null) setDsOn(a.dsOn); if (a.dsAmt != null) setDsAmt(a.dsAmt);
    if (a.flOn != null) setFlOn(a.flOn); if (a.flFq != null) setFlFq(a.flFq); if (a.flRs != null) setFlRs(a.flRs);
    if (a.chOn != null) setChOn(a.chOn);
    if (a.numTracks != null) setNumTracks(Math.max(1, Math.min(4, a.numTracks)));
    if (a.tracks) { a.tracks.forEach((tp, i) => { if (i < 4) { if (tp.src) setTrack(i, { src: tp.src }); if (tp.octOff != null) setTrack(i, { octOff: tp.octOff }); if (tp.wav) setTrack(i, { wav: tp.wav }); if (tp.muted != null) setTrack(i, { muted: tp.muted }); } }); }
  };
  const applyPreset = (p) => applyAdj(p);

  // Agent system prompt (shared across providers)
  const agentSystemPrompt = (st) => `You are a music AI inside a multi-track number sonification app. It plays up to 4 number tracks (π,e,φ,√2) simultaneously to create harmonics. Each track has its own source, octave offset(-3..+3), waveform, and mute state. Global settings control scale, mapping, rhythm, effects.
State: ${JSON.stringify(st)}
Global keys: mapMode(${MAP_MODES}), rhyMode(${RHY_MODES}), scale(${Object.keys(SCALES)}), root(any note), baseOct(2-6), spd(50-500ms), vol(-30..0), atk,dec,sus,rel, rvOn/rvDec/rvWet, dlOn/dlTm/dlFb/dlWet, dsOn/dsAmt, flOn/flFq/flRs, chOn, numTracks(1-4)
You can also set per-track: tracks:[{src,octOff,wav,muted},...]
Reply ONLY with valid JSON: {"message":"your explanation","adjustments":{...changed keys...}}`;

  const sendAgent = async () => {
    if (!agIn.trim() || agLoad || !aiActive) return;
    const msg = agIn.trim(); setAgIn("");
    setAgMsgs(p => [...p, { role: "user", text: msg }]); setAgLoad(true);
    const st = { numTracks, tracks: tracks.slice(0, numTracks).map(t => ({ src: t.src, octOff: t.octOff, wav: t.wav, muted: t.muted })), mapMode, rhyMode, scale, root, baseOct, spd, vol, atk, dec, sus, rel, rvOn, rvDec, rvWet, dlOn, dlTm, dlFb, dlWet, dsOn, dsAmt, flOn, flFq, flRs, chOn };
    const sysPrompt = agentSystemPrompt(st);

    try {
      let raw = "";
      if (aiProvider === "claude") {
        const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST",
          headers: { "Content-Type": "application/json", "x-api-key": aiKey, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
          body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system: sysPrompt, messages: [{ role: "user", content: msg }] }) });
        const data = await r.json();
        if (data.error) throw new Error(data.error.message || "Claude API error");
        raw = data.content.map(c => c.text || "").join("");
      } else if (aiProvider === "openai") {
        const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${aiKey}` },
          body: JSON.stringify({ model: "gpt-4o-mini", max_tokens: 1000, messages: [{ role: "system", content: sysPrompt }, { role: "user", content: msg }] }) });
        const data = await r.json();
        if (data.error) throw new Error(data.error.message || "OpenAI API error");
        raw = data.choices?.[0]?.message?.content || "";
      } else if (aiProvider === "gemini") {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${aiKey}`, { method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: sysPrompt }] }, contents: [{ parts: [{ text: msg }] }] }) });
        const data = await r.json();
        if (data.error) throw new Error(data.error.message || "Gemini API error");
        raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      }
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
      if (parsed.adjustments) applyAdj(parsed.adjustments);
      setAgMsgs(p => [...p, { role: "assistant", text: parsed.message || "Done!" }]);
    } catch (e) {
      setAgMsgs(p => [...p, { role: "assistant", text: `Error: ${e.message || "Something went wrong — check your API key and try again."}` }]);
    }
    setAgLoad(false);
  };

  const clearAiConfig = () => { setAiProvider(""); setAiKey(""); setAgMsgs([]); setAgOpen(false); };

  const bb = { border: `1px solid ${P.bd}`, background: P.sf, color: P.txd, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" };

  return (<div style={{ minHeight: "100vh", background: P.bg, color: P.tx, fontFamily: "'DM Sans', sans-serif" }}>
    <link href="https://fonts.googleapis.com/css2?family=Crimson+Pro:wght@300;600&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet" />
    <style>{`*{box-sizing:border-box}::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:${P.bd};border-radius:2px}input::placeholder{color:${P.txm}}`}</style>
    <div style={{ position: "fixed", inset: 0, opacity: 0.02, background: "repeating-linear-gradient(0deg, transparent, transparent 2px, #fff 2px, #fff 3px)", pointerEvents: "none" }} />
    <div style={{ position: "fixed", inset: 0, background: `radial-gradient(ellipse at 25% 15%, ${P.goldG} 0%, transparent 50%), radial-gradient(ellipse at 75% 85%, ${P.tealD} 0%, transparent 50%)`, pointerEvents: "none" }} />

    <div style={{ maxWidth: 860, margin: "0 auto", padding: "16px 14px", position: "relative", zIndex: 1 }}>
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <h1 style={{ fontFamily: "'Crimson Pro', serif", fontSize: 30, fontWeight: 300, letterSpacing: 3, margin: 0 }}><span style={{ color: P.gold, fontWeight: 600 }}>∞</span> Sonifier</h1>
        <p style={{ fontFamily: "monospace", fontSize: 8, color: P.txm, letterSpacing: 3, textTransform: "uppercase", marginTop: 4 }}>multi-track number harmonics</p></div>

      <div style={{ marginBottom: 10 }}><WaveCanvas analyser={analyserRef.current} /></div>

      <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={resetAll} style={{ ...bb, width: 32, height: 32, borderRadius: 6, fontSize: 13 }}>⏹</button>
        <button onClick={anyPlaying ? pauseAll : playAll} style={{ ...bb, width: 44, height: 44, borderRadius: "50%", fontSize: 16, fontWeight: 700, background: P.gold, color: P.bg, border: `1px solid ${P.gold}` }}>{anyPlaying ? "⏸" : "▶"}</button>
        <div style={{ marginLeft: 8 }}><Knob label="Speed" value={spd} min={50} max={500} step={10} onChange={setSpd} color={P.gold} unit="ms" /></div>
        <div style={{ marginLeft: 4 }}><Knob label="Vol" value={vol} min={-30} max={0} step={1} onChange={setVol} color={P.teal} unit="dB" /></div>
        <div style={{ marginLeft: 8, display: "flex", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 8, color: P.txm, fontFamily: "monospace", textTransform: "uppercase" }}>Tracks</span>
          {[1, 2, 3, 4].map(n => <Chip key={n} label={n + ""} active={numTracks === n} onClick={() => setNumTracks(n)} color={P.gold} />)}
        </div></div>

      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "center", marginBottom: 12 }}>
        {Object.keys(PRESETS).map(n => <button key={n} onClick={() => applyPreset(PRESETS[n])} style={{ padding: "3px 10px", borderRadius: 14, border: `1px solid ${P.bdh}`, background: P.sfh, color: P.txd, fontSize: 8, fontFamily: "monospace", cursor: "pointer" }}>{n}</button>)}</div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
        {tracks.slice(0, numTracks).map((t, ti) => { const c = TCOLORS[ti], digits = getDigits(t); return (
          <div key={ti} style={{ background: P.sf, border: `1px solid ${t.muted ? P.bd : c + "44"}`, borderRadius: 8, padding: "8px 10px", opacity: t.muted ? 0.5 : 1, transition: "all 0.2s" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: t.playing ? c : P.bd, boxShadow: t.playing ? `0 0 6px ${c}` : "none" }} />
              <span style={{ fontSize: 9, fontFamily: "monospace", color: c, fontWeight: 700, letterSpacing: 1, minWidth: 50 }}>{TNAMES[ti]}</span>
              <div style={{ display: "flex", gap: 3 }}>
                {SRCS.map(s => <Chip key={s} label={s} active={t.src === s} onClick={() => { resetTrack(ti); setTrack(ti, { src: s }); }} color={c} />)}
                <Chip label="Custom" active={t.src === "custom"} onClick={() => { resetTrack(ti); setTrack(ti, { src: "custom" }); }} color={P.rose} /></div>
              <div style={{ flex: 1 }} />
              <button onClick={() => resetTrack(ti)} title="Reset" style={{ ...bb, width: 22, height: 22, borderRadius: 4, fontSize: 10 }}>⏹</button>
              <button onClick={() => t.playing ? pauseTrack(ti) : playTrack(ti)} title={t.playing ? "Pause" : "Play"} style={{ ...bb, width: 26, height: 26, borderRadius: "50%", fontSize: 11, background: t.playing ? c : P.sf, color: t.playing ? P.bg : c, border: `1px solid ${c}` }}>{t.playing ? "⏸" : "▶"}</button>
              <button onClick={() => toggleMute(ti)} title={t.muted ? "Unmute" : "Mute"} style={{ ...bb, width: 22, height: 22, borderRadius: 4, fontSize: 9, color: t.muted ? P.rose : P.txd, border: `1px solid ${t.muted ? P.rose : P.bd}` }}>M</button></div>
            {t.src === "custom" && <input value={t.custom} onChange={e => setTrack(ti, { custom: e.target.value })} placeholder="Paste digits..."
              style={{ width: "100%", padding: "5px 8px", background: P.bg, border: `1px solid ${P.bd}`, borderRadius: 3, color: P.tx, fontFamily: "monospace", fontSize: 10, outline: "none", marginBottom: 4 }} />}
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ flex: 1 }}><DigitViz digits={digits} idx={t.idx} color={c} /></div>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, alignItems: "center" }}>
                <span style={{ fontSize: 6, color: P.txm, fontFamily: "monospace", textTransform: "uppercase", letterSpacing: 1 }}>Wave</span>
                <div style={{ display: "flex", gap: 2 }}>{WAVES.map(w => <button key={w} onClick={() => setTrack(ti, { wav: w })} style={{ padding: "2px 5px", borderRadius: 2, border: `1px solid ${t.wav === w ? c : P.bd}`, background: t.wav === w ? c + "20" : "transparent", color: t.wav === w ? c : P.txm, fontSize: 7, fontFamily: "monospace", cursor: "pointer" }}>{w.slice(0, 3)}</button>)}</div></div>
              <div><Knob label="Oct±" value={t.octOff} min={-3} max={3} step={1} onChange={v => setTrack(ti, { octOff: v })} color={c} /></div></div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3 }}>
              <span style={{ fontSize: 7, fontFamily: "monospace", color: P.txm }}>{digits.length} digits</span>
              <span style={{ fontSize: 7, fontFamily: "monospace", color: c }}>{t.played} notes · pos {t.idx}</span></div></div>); })}</div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
        <Box title="Mapping" color={P.teal}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 3, marginBottom: 4 }}>{MAP_MODES.map(m => <Chip key={m} label={m} active={mapMode === m} onClick={() => setMapMode(m)} color={P.teal} />)}</div>
          <div style={{ fontSize: 7, color: P.txm, fontFamily: "monospace", fontStyle: "italic", marginBottom: 5 }}>{MAP_DESC[mapMode]}</div>
          <div style={{ fontSize: 6, color: P.txm, textTransform: "uppercase", letterSpacing: 1, fontFamily: "monospace", fontWeight: 700, marginBottom: 2 }}>Scale</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 2, marginBottom: 4 }}>{Object.keys(SCALES).map(s => <Chip key={s} label={s} active={scale === s} onClick={() => setScale(s)} color={P.teal} />)}</div>
          <div style={{ fontSize: 6, color: P.txm, textTransform: "uppercase", letterSpacing: 1, fontFamily: "monospace", fontWeight: 700, marginBottom: 2 }}>Root</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 2, marginBottom: 4 }}>{N12.map(n => <Chip key={n} label={n} active={root === n} onClick={() => setRoot(n)} color={P.teal} />)}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <Knob label="Base Oct" value={baseOct} min={2} max={6} step={1} onChange={setBaseOct} color={P.teal} />
            <div style={{ marginTop: 6 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>{RHY_MODES.map(m => <Chip key={m} label={m} active={rhyMode === m} onClick={() => setRhyMode(m)} color={P.violet} />)}</div>
              <div style={{ fontSize: 7, color: P.txm, fontFamily: "monospace", fontStyle: "italic", marginTop: 3 }}>{RHY_DESC[rhyMode]}</div></div></div></Box>

        <Box title="Synth & Effects" color={P.rose}>
          <div style={{ display: "flex", gap: 8, marginBottom: 8, justifyContent: "center" }}>
            <Knob label="Atk" value={atk} min={0.001} max={2} step={0.01} onChange={setAtk} color={P.gold} />
            <Knob label="Dec" value={dec} min={0.01} max={2} step={0.01} onChange={setDec} color={P.gold} />
            <Knob label="Sus" value={sus} min={0} max={1} step={0.01} onChange={setSus} color={P.gold} />
            <Knob label="Rel" value={rel} min={0.01} max={4} step={0.01} onChange={setRel} color={P.gold} /></div>
          <Tog label="Reverb" active={rvOn} onChange={setRvOn} color={P.rose} />
          {rvOn && <div style={{ display: "flex", gap: 6, margin: "3px 0 5px 34px" }}><Knob label="Dec" value={rvDec} min={0.1} max={10} step={0.1} onChange={setRvDec} color={P.rose} unit="s" /><Knob label="Wet" value={rvWet} min={0} max={1} step={0.01} onChange={setRvWet} color={P.rose} /></div>}
          <Tog label="Delay" active={dlOn} onChange={setDlOn} color={P.rose} />
          {dlOn && <div style={{ display: "flex", gap: 5, margin: "3px 0 5px 34px" }}><Knob label="Tm" value={dlTm} min={0.01} max={1} step={0.01} onChange={setDlTm} color={P.rose} unit="s" /><Knob label="Fb" value={dlFb} min={0} max={0.9} step={0.01} onChange={setDlFb} color={P.rose} /><Knob label="Wet" value={dlWet} min={0} max={1} step={0.01} onChange={setDlWet} color={P.rose} /></div>}
          <Tog label="Distort" active={dsOn} onChange={setDsOn} color={P.rose} />
          {dsOn && <div style={{ margin: "3px 0 5px 34px" }}><Knob label="Amt" value={dsAmt} min={0} max={1} step={0.01} onChange={setDsAmt} color={P.rose} /></div>}
          <Tog label="Filter" active={flOn} onChange={setFlOn} color={P.rose} />
          {flOn && <div style={{ display: "flex", gap: 6, margin: "3px 0 5px 34px" }}><Knob label="Freq" value={flFq} min={100} max={15000} step={50} onChange={setFlFq} color={P.rose} unit="Hz" /><Knob label="Res" value={flRs} min={0} max={20} step={0.5} onChange={setFlRs} color={P.rose} /></div>}
          <Tog label="Chorus" active={chOn} onChange={setChOn} color={P.rose} /></Box></div>

    <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}`}</style>

    {/* ═══════ GEAR / AI CONFIG ═══════ */}
    <div style={{ position: "fixed", bottom: 20, right: 20, zIndex: 100, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>

      {/* AI Config Panel */}
      {aiConfigOpen && <div style={{ width: 310, background: P.sf, border: `1px solid ${P.bd}`, borderRadius: 12, padding: 16, boxShadow: "0 8px 40px #000a" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontFamily: "monospace", fontSize: 11, color: P.gold, fontWeight: 600, letterSpacing: 1 }}>⚙ AI AGENT SETUP</span>
          <button onClick={() => setAiConfigOpen(false)} style={{ background: "none", border: "none", color: P.txm, cursor: "pointer", fontSize: 14 }}>✕</button></div>

        <div style={{ background: P.bg, borderRadius: 6, padding: 10, marginBottom: 12, border: `1px solid ${P.bd}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 6 }}>
            <span style={{ fontSize: 10, color: P.txm }}>🔒</span>
            <span style={{ fontSize: 8, color: P.txm, fontFamily: "monospace", lineHeight: 1.4 }}>Your API key is never stored. It stays in memory only for this session and is sent directly from your browser to the provider.</span></div></div>

        <div style={{ fontSize: 7, color: P.txm, textTransform: "uppercase", letterSpacing: 1, fontFamily: "monospace", fontWeight: 700, marginBottom: 6 }}>Provider</div>
        <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
          {[{ k: "claude", l: "Claude", c: "#d4943c" }, { k: "openai", l: "ChatGPT", c: "#4dd8c8" }, { k: "gemini", l: "Gemini", c: "#9b7eef" }].map(p =>
            <button key={p.k} onClick={() => setAiProvider(p.k)} style={{ flex: 1, padding: "6px 0", borderRadius: 5, border: `1px solid ${aiProvider === p.k ? p.c : P.bd}`, background: aiProvider === p.k ? p.c + "20" : "transparent", color: aiProvider === p.k ? p.c : P.txd, fontSize: 9, fontFamily: "monospace", cursor: "pointer", fontWeight: aiProvider === p.k ? 700 : 400 }}>{p.l}</button>)}
        </div>

        {aiProvider && <>
          <div style={{ fontSize: 7, color: P.txm, textTransform: "uppercase", letterSpacing: 1, fontFamily: "monospace", fontWeight: 700, marginBottom: 4 }}>API Key</div>
          <input value={aiKey} onChange={e => setAiKey(e.target.value)}
            placeholder={aiProvider === "claude" ? "sk-ant-..." : aiProvider === "openai" ? "sk-..." : "AIza..."}
            type="password"
            style={{ width: "100%", padding: "7px 9px", background: P.bg, border: `1px solid ${P.bd}`, borderRadius: 4, color: P.tx, fontFamily: "monospace", fontSize: 10, outline: "none", marginBottom: 10 }} />
        </>}

        <div style={{ display: "flex", gap: 6 }}>
          {aiActive && <button onClick={() => { setAiConfigOpen(false); setAgOpen(true); }} style={{ flex: 1, padding: "7px 0", borderRadius: 5, border: "none", background: P.gold, color: P.bg, fontFamily: "monospace", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>Open Agent</button>}
          {(aiProvider || aiKey) && <button onClick={clearAiConfig} style={{ padding: "7px 12px", borderRadius: 5, border: `1px solid ${P.rose}`, background: "transparent", color: P.rose, fontFamily: "monospace", fontSize: 9, cursor: "pointer" }}>Clear Key</button>}
        </div>
      </div>}

      {/* Agent Chat Panel */}
      {agOpen && aiActive && <div style={{ width: 310, height: 380, background: P.sf, border: `1px solid ${P.bd}`, borderRadius: 12, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 8px 40px #000a" }}>
        <div style={{ padding: "8px 12px", borderBottom: `1px solid ${P.bd}`, display: "flex", justifyContent: "space-between", alignItems: "center", background: P.sfh }}>
          <span style={{ fontFamily: "monospace", fontSize: 10, color: P.gold, fontWeight: 600, letterSpacing: 1 }}>🤖 {aiProvider === "claude" ? "CLAUDE" : aiProvider === "openai" ? "CHATGPT" : "GEMINI"} AGENT</span>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={() => { setAgOpen(false); setAiConfigOpen(true); }} title="Settings" style={{ background: "none", border: "none", color: P.txm, cursor: "pointer", fontSize: 12, padding: 0 }}>⚙</button>
            <button onClick={() => setAgOpen(false)} style={{ background: "none", border: "none", color: P.txm, cursor: "pointer", fontSize: 14, padding: 0 }}>✕</button></div></div>
        <div style={{ flex: 1, overflowY: "auto", padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          {agMsgs.length === 0 && <div style={{ textAlign: "center", padding: 14 }}>
            <div style={{ fontSize: 24, marginBottom: 5 }}>🎵</div>
            <p style={{ fontSize: 9, color: P.txm, fontFamily: "monospace", lineHeight: 1.5 }}>Ask me to shape the harmonics!</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 8 }}>
              {["Dreamy 3-track harmony", "Make π and e duet", "Chaotic all 4 tracks", "Zen with Japanese scale"].map(s =>
                <button key={s} onClick={() => setAgIn(s)} style={{ padding: "4px 8px", borderRadius: 4, border: `1px solid ${P.bd}`, background: "transparent", color: P.txd, fontSize: 8, fontFamily: "monospace", cursor: "pointer", textAlign: "left" }}>{s}</button>)}</div></div>}
          {agMsgs.map((m, i) => <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "85%", padding: "6px 10px", borderRadius: 8, background: m.role === "user" ? P.gold + "22" : P.sfh, border: `1px solid ${m.role === "user" ? P.goldD : P.bd}`, color: m.role === "user" ? P.gold : P.tx, fontSize: 10, lineHeight: 1.4 }}>{m.text}</div>)}
          {agLoad && <div style={{ alignSelf: "flex-start", padding: "6px 10px", borderRadius: 8, background: P.sfh, border: `1px solid ${P.bd}`, color: P.txm, fontSize: 10, fontFamily: "monospace" }}><span style={{ animation: "pulse 1s infinite" }}>Thinking...</span></div>}
        </div>
        <div style={{ padding: "7px 9px", borderTop: `1px solid ${P.bd}`, display: "flex", gap: 6 }}>
          <input value={agIn} onChange={e => setAgIn(e.target.value)} onKeyDown={e => e.key === "Enter" && sendAgent()} placeholder="Shape the harmonics..."
            style={{ flex: 1, padding: "6px 8px", background: P.bg, border: `1px solid ${P.bd}`, borderRadius: 4, color: P.tx, fontFamily: "monospace", fontSize: 10, outline: "none" }} />
          <button onClick={sendAgent} disabled={agLoad} style={{ padding: "6px 10px", borderRadius: 4, border: "none", background: P.gold, color: P.bg, fontFamily: "monospace", fontSize: 10, fontWeight: 700, cursor: "pointer", opacity: agLoad ? 0.5 : 1 }}>Send</button></div>
      </div>}

      {/* FAB buttons */}
      <div style={{ display: "flex", gap: 8 }}>
        {aiActive && !agOpen && <button onClick={() => setAgOpen(true)} style={{ width: 48, height: 48, borderRadius: "50%", border: `2px solid ${P.gold}`, background: P.sf, color: P.gold, fontSize: 18, cursor: "pointer", boxShadow: `0 4px 20px ${P.goldG}`, display: "flex", alignItems: "center", justifyContent: "center" }}>🤖</button>}
        {!aiConfigOpen && !agOpen && <button onClick={() => setAiConfigOpen(true)} style={{ width: 48, height: 48, borderRadius: "50%", border: `1px solid ${P.bd}`, background: P.sf, color: aiActive ? P.gold : P.txm, fontSize: 20, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: aiActive ? `0 4px 20px ${P.goldG}` : "none" }}>⚙</button>}
      </div>
    </div>
  </div>);
}
