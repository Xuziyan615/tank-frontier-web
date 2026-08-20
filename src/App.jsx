import { useCallback, useRef, useState } from 'react'
import { GameCanvas } from './GameCanvas.jsx'
import './styles.css'

const initialHud = { level: 1, score: 0, lives: 3, enemies: 3, muted: false }

function Icon({ name }) {
  const paths = {
    target: <><circle cx="12" cy="12" r="7" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
    heart: <path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z" />,
    tank: <><rect x="4" y="8" width="16" height="10" rx="2" /><path d="M8 8V5h8v3M12 5V2M2 18h20" /></>,
    play: <path d="m8 5 11 7-11 7V5Z" />,
    pause: <><path d="M8 5v14M16 5v14" /></>,
    sound: <><path d="M4 10h4l5-4v12l-5-4H4z" /><path d="M17 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" /></>,
  }
  return <svg className={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>
}

function Metric({ icon, label, value, tone = '' }) {
  return <div className={`metric-row ${tone}`}><Icon name={icon} /><span>{label}</span><strong>{value}</strong></div>
}

function MobileControls({ screen, control }) {
  if (screen !== 'playing') return null

  const holdButton = (direction, label) => <button
    className="touch-button direction-button"
    aria-label={label}
    onPointerDown={(event) => {
      event.preventDefault()
      event.currentTarget.setPointerCapture?.(event.pointerId)
      control(direction, true)
    }}
    onPointerUp={(event) => {
      event.preventDefault()
      control(direction, false)
    }}
    onPointerCancel={() => control(direction, false)}
    onPointerLeave={() => control(direction, false)}
  >{label}</button>

  return <div className="mobile-controls" aria-label="移动端游戏控制">
    <div className="touch-pad">
      <span />
      {holdButton('up', '上')}
      <span />
      {holdButton('left', '左')}
      <span className="touch-pad-center">·</span>
      {holdButton('right', '右')}
      <span />
      {holdButton('down', '下')}
      <span />
    </div>
    <button className="touch-button fire-button" aria-label="开火" onPointerDown={(event) => { event.preventDefault(); control('fire', true) }}>开火</button>
  </div>
}

function Overlay({ screen, command }) {
  if (screen === 'playing') return null
  if (screen === 'menu') {
    return <div className="screen-overlay menu-overlay">
      <div className="overlay-copy"><span className="signal-line">战术模拟 // 待命</span><h2>开始任务</h2><p>守护绿色基地，清除所有敌军波次。</p></div>
      <button className="primary-button" onClick={() => command('start')}><Icon name="play" /> 开始任务</button>
      <button className="secondary-button" onClick={() => command('help')}>操作说明</button>
    </div>
  }
  if (screen === 'help') {
    return <div className="screen-overlay help-overlay"><span className="signal-line">作战手册</span><h2>操作说明</h2><div className="help-grid"><span>WASD / 方向键</span><em>移动坦克</em><span>SPACE</span><em>开火</em><span>P</span><em>暂停</em><span>M</span><em>音效开关</em></div><button className="secondary-button" onClick={() => command('menu')}>返回菜单</button></div>
  }
  const overlays = {
    paused: ['系统暂停', '按 P 或使用控制台继续。', '继续'],
    levelClear: ['关卡完成', '敌方单位已清除。进入下一区域。', '下一关'],
    gameOver: ['任务失败', '基地或全部生命已损失。', '重新开始'],
    victory: ['任务完成', '三个区域已清除，前线安全。', '再玩一次'],
  }
  const [title, message, action] = overlays[screen] || overlays.paused
  return <div className="screen-overlay result-overlay"><span className="signal-line">任务控制</span><h2>{title}</h2><p>{message}</p><button className="primary-button" onClick={() => command(screen === 'levelClear' ? 'confirm' : screen === 'paused' ? 'pause' : 'restart')}><Icon name={screen === 'paused' ? 'play' : 'target'} /> {action}</button><button className="secondary-button" onClick={() => command('menu')}>返回菜单</button></div>
}

export default function App() {
  const canvasRef = useRef(null)
  const [screen, setScreen] = useState('menu')
  const [hud, setHud] = useState(initialHud)
  const command = useCallback((name) => canvasRef.current?.command(name), [])
  const control = useCallback((name, active) => canvasRef.current?.touch(name, active), [])
  const screenLabels = { menu: '主菜单', help: '操作说明', playing: '实时', paused: '已暂停', levelClear: '关卡完成', gameOver: '任务失败', victory: '任务完成' }
  const screenLabel = screenLabels[screen] || screen

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand-lockup"><span className="brand-mark">TF</span><h1>坦克前线</h1></div>
      <div className="topbar-status"><span className="status-dot" /> {screenLabel} <span className="topbar-divider" /> 本地版本 01</div>
    </header>
    <div className="workspace">
      <section className="arena-column">
        <div className="arena-header"><span>区域 {String(hud.level).padStart(2, '0')}</span><span className="arena-coordinates">网格 24 × 16 // 防御网络</span></div>
        <div className="arena-frame"><GameCanvas ref={canvasRef} onHud={setHud} onScreen={setScreen} /><Overlay screen={screen} command={command} /></div>
        <div className="arena-footer"><span><i className="legend-dot amber" /> 玩家单位</span><span><i className="legend-dot red" /> 敌对单位</span><span><i className="legend-dot green" /> 基地</span><span className="footer-note">砖墙：可摧毁 // 钢墙：强化</span></div>
        <MobileControls screen={screen} control={control} />
      </section>
      <aside className="control-rail">
        <div className="rail-heading"><div><span className="signal-line">指挥台</span><h2>任务控制</h2></div><span className="rail-code">TF-01</span></div>
        <div className="metrics"><Metric icon="target" label="关卡" value={`${hud.level}/3`} /><Metric icon="star" label="分数" value={String(hud.score).padStart(5, '0')} tone="gold" /><Metric icon="heart" label="生命" value={hud.lives} tone="green" /><Metric icon="tank" label="敌人" value={hud.enemies} tone="red" /></div>
        <div className="rail-state"><span className="signal-line">当前状态</span><strong>{screen === 'playing' ? '交战中' : screenLabel}</strong><span className="state-line" /></div>
        <div className="rail-actions"><button className="rail-button start" onClick={() => command(screen === 'playing' ? 'pause' : screen === 'paused' ? 'pause' : 'start')}><Icon name={screen === 'playing' ? 'pause' : 'play'} /> <span>{screen === 'playing' ? '暂停' : '开始'}</span></button><button className="rail-button sound" onClick={() => command('mute')}><Icon name="sound" /> <span>音效 {hud.muted ? '关' : '开'}</span></button></div>
        <div className="control-note"><span className="note-index">01</span><div><strong>守护基地</strong><p>保护绿色指挥核心，同时清除所有敌军波次。</p></div></div>
        <div className="control-note"><span className="note-index">02</span><div><strong>读取网格</strong><p>砖墙可以被炮火摧毁，钢墙能够守住防线。</p></div></div>
        <div className="rail-bottom"><span>键盘已连接</span><span>帧率 60</span></div>
      </aside>
    </div>
  </main>
}
