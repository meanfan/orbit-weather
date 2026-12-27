import { useId } from 'react'
import type { Sky } from './weather'

export function Symbol({ sky, size = 34 }: { sky: Sky; size?: number }) {
  const id = useId()
  const url = (n: string) => 'url(#' + id + n + ')'
  const sunny = sky === 'sun' || sky === 'dust' || sky === 'partly'
  const night = sky === 'night' || sky === 'haze' || sky === 'few'
  const cloudy =
    sky === 'cloud' ||
    sky === 'partly' ||
    sky === 'few' ||
    sky === 'storm' ||
    sky === 'rain' ||
    sky === 'snow'
  const hazy = sky === 'dust' || sky === 'haze' || sky === 'fog'
  return (
    <svg
      aria-hidden="true"
      className={'symbol ' + sky}
      viewBox="0 0 48 48"
      height={size}
      width={size}
      fill="none"
    >
      <defs>
        <linearGradient id={id + 's'} x1=".2" x2=".75" y2="1">
          <stop stopColor="#fff3a1" />
          <stop offset=".45" stopColor="#ffcc56" />
          <stop offset="1" stopColor="#ff852c" />
        </linearGradient>
        <linearGradient id={id + 'm'} x1=".2" x2=".8" y2="1">
          <stop stopColor="#faf4d7" />
          <stop offset="1" stopColor="#ffcd82" />
        </linearGradient>
        <linearGradient id={id + 'c'} x1=".35" x2=".6" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#9aafce" />
        </linearGradient>
        <linearGradient id={id + 'h'}>
          <stop stopColor="#f6b673" />
          <stop offset=".52" stopColor="#fff2dc" />
          <stop offset="1" stopColor="#ffcca7" />
        </linearGradient>
      </defs>
      {sunny && (
        <g
          transform={
            cloudy ? 'translate(1.6 .3) scale(.71)' : hazy ? 'translate(3 -1) scale(.87)' : undefined
          }
        >
          <circle cx="24" cy="24" r="13.8" fill={url('s')} />
          <g stroke="#ffbc4f" strokeWidth="3.2" strokeLinecap="round">
            {Array.from({ length: 8 }, (_, i) =>
              hazy && i >= 3 && i <= 5 ? null : (
                <path key={i} d="M24 2.5V5.6" transform={'rotate(' + i * 45 + ' 24 24)'} />
              ),
            )}
          </g>
        </g>
      )}
      {night && (
        <g transform={cloudy ? 'translate(0 -1) scale(.8)' : hazy ? 'translate(1 -3) scale(.94)' : undefined}>
          <path d="M21 5.4a18.4 18.4 0 1 0 21 23.2A18 18 0 0 1 21 5.4Z" fill={url('m')} />
          <path d="M34 4l1.5 5L41 11l-5.5 1.5L34 18l-1.7-5.5L27 11l5.3-2Z" fill="#fff4c8" />
          <circle cx="42" cy="19" r="1.6" fill="#fff" />
        </g>
      )}
      {hazy && (
        <g stroke={url(sky === 'dust' ? 'h' : 'c')} strokeLinecap="round" strokeWidth="4.4">
          <path d="M5 27H35 M14 34H43 M6 41H31" />
          {sky === 'fog' && <path d="M8 12H38M14 19H43" />}
        </g>
      )}
      {cloudy && (
        <path
          transform={
            sky === 'cloud'
              ? 'translate(-3 -7) scale(1.1)'
              : sky === 'partly' || sky === 'few'
                ? undefined
                : 'translate(-2 -11) scale(1.08)'
          }
          d="M13 40a8.5 8.5 0 0 1 .4-17 12 12 0 0 1 23 2A7.5 7.5 0 0 1 38 40Z"
          fill={url('c')}
        />
      )}
      {sky === 'storm' && <path d="M24 26h9l-6 8h5L18 47l4-10h-5Z" fill={url('s')} />}
      {sky === 'rain' && (
        <path
          d="M16 35l-3 7M26 35l-3 7M36 35l-3 7"
          stroke="#73c1ff"
          strokeLinecap="round"
          strokeWidth="3.8"
        />
      )}
      {sky === 'snow' && (
        <g fill="white">
          {[14, 24, 34].map((x) => (
            <circle key={x} cx={x} cy={x === 24 ? 42 : 38} r="2.4" />
          ))}
        </g>
      )}
      {(sky === 'wind' || sky === 'sandstorm') && (
        <path
          d="M7 16h19a5 5 0 1 0-5-5M3 24h36a5 5 0 1 0-5-5M7 32h20a5 5 0 1 1-5 5"
          stroke={url('h')}
          strokeWidth="3.9"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}
