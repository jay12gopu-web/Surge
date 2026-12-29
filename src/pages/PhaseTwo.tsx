import { useState } from 'react'
import { BookOpen, Cable, Monitor, Gamepad2, Smartphone, Bot, Medal, Crown } from 'lucide-react'
export function PhaseTwo({ connect = false }: { connect?: boolean }) {
  const [chapter, pick] = useState(0)
  const topics = [
    [
      'Grade 5 · Science',
      'The water cycle',
      'How evaporation, condensation and rainfall move water around Earth.',
    ],
    ['Grade 8 · Maths', 'Linear equations', 'Use inverse operations to solve for one unknown.'],
    [
      'Grade 10 · History',
      'The age of industrialisation',
      'Explore changing patterns of production, technology and labour.',
    ],
    [
      'Grade 12 · Physics',
      'Electric charges and fields',
      'Explore the forces between charges and how fields describe them.',
    ],
  ]
  return (
    <section className="page hub preview-page">
      <div className="eyebrow">
        {connect ? <Cable /> : <BookOpen />} PHASE TWO <span>Coming Soon</span>
      </div>
      {connect ? (
        <>
          <div className="hardware">
            <img alt="Surge Connect USB adapter concept render" src="./scenes/connect.jpg" />
            <div>
              <h1>Surge Connect</h1>
              <p>
                A USB adapter concept for joining your friends’ voice lounge from a console, even in games
                without built-in chat.
              </p>
              <div className="row">
                <Gamepad2 />
                Console <Monitor />
                PC <Smartphone />
                Mobile
              </div>
            </div>
          </div>
          <h2>Compatibility plans</h2>
          <p>
            We plan to explore PlayStation and Xbox support. The concept would link console audio to
            friends using Surge on PC or mobile. Hardware compatibility and partnerships are unconfirmed.
          </p>
        </>
      ) : (
        <>
          <h1>Study Hub</h1>
          <p>
            Optional study spaces for grades 1–12 across CBSE, ICSE, ISC, State Boards and international
            boards.
          </p>
          <div className="study-preview">
            <div>
              <small>SAMPLE CHAPTERS</small>
              {topics.map(([grade, title], i) => (
                <button key={title} aria-pressed={i === chapter} onClick={() => pick(i)}>
                  <small>{grade}</small>
                  {title}
                </button>
              ))}
            </div>
            <article>
              <small>{topics[chapter][0]}</small>
              <h2>{topics[chapter][1]}</h2>
              <p>{topics[chapter][2]}</p>
            </article>
          </div>
          <small>
            Planned for all subjects with practice questions, group sessions, shared whiteboards and study
            timers.
          </small>
        </>
      )}
      <div className="section-line">
        <h2>More in phase two</h2>
        <span className="soon">Coming soon</span>
      </div>
      <div className="roadmap">
        {[
          [Bot, 'Server bots', 'Quizzes, polls, reminders, moderation and study assistance.'],
          [
            Medal,
            'Levels & XP',
            'Meaningful participation earns progress, levels and badges. Server leaderboards will include anti-spam checks.',
          ],
          [
            Crown,
            'Fun roles',
            'Meme Lord, Quiz Whiz, Night Owl, Game Master, Study Legend and Server Veteran. Admins can already create custom roles.',
          ],
        ].map(([Icon, name, text]: any) => (
          <article key={name}>
            <Icon />
            <div>
              <h3>{name}</h3>
              <small>{text}</small>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
