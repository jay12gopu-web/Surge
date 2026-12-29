import { useEffect, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Circle,
  Heart,
  Hexagon,
  Moon,
  Music,
  Star,
  Sun,
  Trophy,
  X,
  Zap,
} from 'lucide-react'
import { Board } from '../components/Board'
import { useData, set } from '../data/store'
import { cls } from '../components/ui'

export function winner(grid: number[], cols: number, run: number) {
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i]) continue
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ]) {
      const end = (i % cols) + dx * (run - 1)
      if (end < 0 || end >= cols) continue
      if (
        Array.from({ length: run }, (_, j) => grid[i + j * (dy * cols + dx)]).every((n) => n === grid[i])
      )
        return grid[i]
    }
  }
  return grid.every(Boolean) ? -1 : 0
}
function Lines({ four = false }: { four?: boolean }) {
  const w = four ? 7 : 3,
    h = four ? 6 : 3
  const [cells, move] = useState<number[]>(Array(w * h).fill(0))
  const turn = (cells.filter(Boolean).length % 2) + 1,
    won = winner(cells, w, four ? 4 : 3)
  const players = four ? ['', 'Purple', 'Gold'] : ['', 'X', 'O']
  function play(i: number) {
    if (won) return
    if (four) {
      i = (i % w) + w * (h - 1)
      while (i >= 0 && cells[i]) i -= w
    }
    if (i >= 0 && !cells[i]) move(cells.map((v, j) => (j === i ? turn : v)))
  }
  return (
    <>
      <h2 role="status">
        {won ? (won === -1 ? 'Draw!' : players[won] + ' wins!') : players[turn] + ' to play'}
      </h2>
      <p className="muted">{four ? 'Tap any column to drop a disc.' : 'Take turns on this device.'}</p>
      <div className={four ? 'connect' : 'tic'}>
        {cells.map((c, i) => (
          <button
            aria-label={'Cell ' + (i + 1) + (c ? ' ' + players[c] : '')}
            key={i}
            onClick={() => play(i)}
            disabled={!!won}
            className={'slot slot-' + c}
          >
            {!four && c !== 0 && (c === 1 ? <X /> : <Circle />)}
          </button>
        ))}
      </div>
    </>
  )
}
function ChessBoard() {
  const [game] = useState(() => new Chess()),
    [from, pick] = useState<Square>(),
    [, refresh] = useState(0)
  const options = from ? game.moves({ square: from, verbose: true }).map((m) => m.to) : []
  function play(square: Square) {
    if (game.isGameOver()) return
    if (from && options.includes(square)) {
      game.move({ from, to: square, promotion: 'q' })
      pick(undefined)
      refresh((t) => t + 1)
    } else pick(game.get(square)?.color === game.turn() ? square : undefined)
  }
  const pieces = 'kqrbnp'
  return (
    <>
      <h2 role="status">
        {game.isCheckmate()
          ? 'Checkmate! ' + (game.turn() === 'w' ? 'Black' : 'White') + ' wins'
          : game.isDraw()
            ? 'Draw'
            : (game.turn() === 'w' ? 'White' : 'Black') + ' to move' + (game.inCheck() ? ' · Check' : '')}
      </h2>
      <small>Two players · Pawns promote to queens</small>
      <div className="chess">
        {game
          .board()
          .flat()
          .map((v, i) => {
            const square = ('abcdefgh'[i % 8] + (8 - Math.floor(i / 8))) as Square
            return (
              <button
                key={square}
                title={square}
                aria-label={square + (v ? ' ' + v.type : '')}
                className={cls(
                  (Math.floor(i / 8) + i) % 2 === 1 && 'dark',
                  square === from && 'chosen',
                  options.includes(square) && 'available',
                  v?.color === 'w' && 'white',
                )}
                onClick={() => play(square)}
              >
                {v ? String.fromCharCode(9818 + pieces.indexOf(v.type)) : ''}
              </button>
            )
          })}
      </div>
      <button
        className="btn"
        disabled={!game.history().length}
        onClick={() => {
          game.undo()
          pick(undefined)
          refresh((n) => n + 1)
        }}
      >
        Undo move
      </button>
    </>
  )
}
function shuffle<T>(values: T[]) {
  const a = [...values]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function Memory() {
  const icons = [Star, Sun, Moon, Heart, Music, Hexagon, Zap, Trophy]
  const [cards] = useState(() => shuffle(Array.from({ length: 16 }, (_, i) => i % 8))),
    [shown, pick] = useState<number[]>([]),
    [found, match] = useState<number[]>([]),
    [tries, inc] = useState(0)
  useEffect(() => {
    if (shown.length !== 2) return
    const t = setTimeout(() => {
      if (cards[shown[0]] === cards[shown[1]]) match((f) => [...f, ...shown])
      pick([])
    }, 600)
    return () => clearTimeout(t)
  }, [shown])
  return (
    <>
      <h2>
        {found.length === 16 ? 'All matched!' : found.length / 2 + ' of 8 pairs'} · {tries}{' '}
        {tries === 1 ? 'turn' : 'turns'}
      </h2>
      <div className="memory">
        {cards.map((v, i) => {
          const I = icons[v],
            open = shown.includes(i) || found.includes(i)
          return (
            <button
              key={i}
              className={open ? 'chosen' : ''}
              aria-label={'Card ' + (i + 1)}
              disabled={open || shown.length > 1}
              onClick={() => {
                if (shown.length) inc(tries + 1)
                pick([...shown, i])
              }}
            >
              {open ? <I /> : '?'}
            </button>
          )
        })}
      </div>
    </>
  )
}
const questions = [
  ['Which planet has the shortest day?', 'Jupiter', 'Earth', 'Mars', 'Neptune'],
  ['Which instrument usually has 88 keys?', 'Piano', 'Trumpet', 'Guitar', 'Cello'],
  ['What is the largest ocean?', 'Pacific', 'Arctic', 'Indian', 'Atlantic'],
  ['Which element has the symbol Fe?', 'Iron', 'Mercury', 'Fluorine', 'Gold'],
  ['How many sides does a dodecagon have?', '12', '8', '10', '16'],
]
function Trivia() {
  const [deck] = useState(() =>
    shuffle(questions).map(([q, ...a]) => ({ q, options: shuffle(a), answer: a[0] })),
  )
  const [i, next] = useState(0),
    [answer, choose] = useState(''),
    [score, point] = useState(0)
  if (i === deck.length)
    return (
      <h2>
        Final score · {score} / {deck.length}
      </h2>
    )
  const item = deck[i]
  return (
    <>
      <small>Question {i + 1} of 5</small>
      <h2>{item.q}</h2>
      <div className="answers">
        {item.options.map((s) => (
          <button
            className={cls(
              'btn',
              !!answer && s === item.answer && 'positive',
              answer === s && answer !== item.answer && 'danger',
            )}
            key={s}
            disabled={!!answer}
            onClick={() => {
              choose(s)
              if (s === item.answer) point(score + 1)
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {answer && (
        <button
          className="primary"
          onClick={() => {
            next(i + 1)
            choose('')
          }}
        >
          Next
        </button>
      )}
    </>
  )
}
const words = [
  'guitar',
  'sunrise',
  'rocket',
  'pencil',
  'turtle',
  'forest',
  'rainbow',
  'island',
  'planet',
  'camera',
  'piano',
]
function Word({ drawing = false }: { drawing?: boolean }) {
  const [word] = useState(() => shuffle(words)[0]),
    [letters] = useState(() => shuffle([...word]).join('')),
    [stage, go] = useState(drawing ? 0 : 2),
    [guess, change] = useState(''),
    [wrong, tip] = useState(false)
  return (
    <>
      {drawing ? (
        <>
          {stage === 0 && (
            <button className="primary" onClick={() => go(1)}>
              Reveal word to artist
            </button>
          )}
          {stage === 1 && (
            <>
              <h2>Draw a {word}</h2>
              <button className="btn" onClick={() => go(2)}>
                Hide word and pass device
              </button>
            </>
          )}
          {stage > 0 && <Board />}
        </>
      ) : (
        <h2 className="tracking-widest uppercase">
          {letters === word ? word.slice(1) + word[0] : letters}
        </h2>
      )}
      {stage === 2 && (
        <>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              if (guess.trim().toLowerCase() === word) go(3)
              else tip(true)
            }}
          >
            <input
              className="field"
              value={guess}
              onChange={(e) => {
                change(e.target.value)
                tip(false)
              }}
              placeholder="Your guess"
              required
            />
            <button className="primary">Guess</button>
          </form>
          {wrong && <span>Try again · {word.length} letters</span>}
          <button className="btn" onClick={() => go(4)}>
            Give up
          </button>
        </>
      )}
      {stage >= 3 && (
        <h2>
          {stage === 3 ? 'Correct!' : 'The answer was'} {word}
        </h2>
      )}
    </>
  )
}
function Racing() {
  const [lane, steer] = useState(1),
    [run, start] = useState(false),
    [end, crash] = useState(false),
    [score, point] = useState(0),
    [cars, move] = useState<{ x: number; y: number }[]>([])
  const best = useData((s) => s.best),
    counter = useRef(0)
  const drive = (n: number) => steer((l) => Math.max(0, Math.min(2, l + n)))
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowLeft') drive(-1)
      if (e.key === 'ArrowRight') drive(1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    if (!run) return
    const t = setInterval(() => {
      counter.current++
      const c = counter.current
      move((list) => [
        ...list.filter((a) => a.y < 105).map((a) => ({ ...a, y: a.y + 2.2 + Math.min(1.8, c / 300) })),
        ...(c % 22 === 1 ? [{ x: Math.floor(Math.random() * 3), y: -10 }] : []),
      ])
      if (c % 5 === 0) point((n) => n + 1)
    }, 42)
    return () => clearInterval(t)
  }, [run])
  useEffect(() => {
    if (run && cars.some((a) => a.x === lane && a.y > 71 && a.y < 92)) {
      start(false)
      crash(true)
      if (score > best) set({ best: score })
    }
  }, [cars, lane])
  return (
    <>
      <h2>
        {end ? 'Crashed! ' : ''}
        {score} pts · Best {best}
      </h2>
      <div className="road">
        {cars.map((c, i) => (
          <Car key={i} style={{ top: c.y + '%', left: c.x * 33.33 + 16.66 + '%' }} />
        ))}
        <Car className="racer" style={{ left: lane * 33.33 + 16.66 + '%' }} />
      </div>
      <div className="row">
        <button className="btn" aria-label="Left" onClick={() => drive(-1)}>
          <ArrowLeft />
        </button>
        <button className="primary" disabled={end} onClick={() => start(!run)}>
          {end ? 'Game over' : run ? 'Pause' : 'Drive'}
        </button>
        <button aria-label="Right" className="btn" onClick={() => drive(1)}>
          <ArrowRight />
        </button>
      </div>
    </>
  )
}
export default function Play({ id }: { id: number }) {
  return [
    <ChessBoard />,
    <Lines />,
    <Word drawing />,
    <Trivia />,
    <Word />,
    <Lines four />,
    <Memory />,
    <Racing />,
  ][id]
}
