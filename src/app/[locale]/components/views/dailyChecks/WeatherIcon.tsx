import React from 'react'

type WeatherIconProps = {
  code: string
  className?: string
}

/**
 * Crisp vector weather icons mapped from OpenWeatherMap icon codes
 * (e.g. `01d`, `02n`, `10d`), avoiding external raster PNGs.
 */
const WeatherIcon: React.FC<WeatherIconProps> = ({
  code,
  className = 'h-8 w-8',
}) => {
  const prefix = code.slice(0, 2)
  const isNight = code.endsWith('n')

  if (prefix === '01') {
    if (isNight) {
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-sky-300 ${className}`}
          aria-hidden="true"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )
    }
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`text-amber-400 ${className}`}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    )
  }

  if (prefix === '02') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`text-amber-300 ${className}`}
        aria-hidden="true"
      >
        <path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.947 12.65a4 4 0 0 0-5.925-4.128" />
        <path
          d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"
          className="text-gray-300"
        />
      </svg>
    )
  }

  if (prefix === '09' || prefix === '10') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`text-sky-400 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"
          className="text-gray-300"
        />
        <path d="M8 19v2M12 19v2M16 19v2" />
      </svg>
    )
  }

  if (prefix === '11') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`text-amber-400 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"
          className="text-gray-300"
        />
        <path d="m13 12-3 5h4l-3 5" />
      </svg>
    )
  }

  if (prefix === '13') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`text-cyan-200 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"
          className="text-gray-300"
        />
        <path d="M8 19h.01M12 19h.01M16 19h.01M10 21h.01M14 21h.01" />
      </svg>
    )
  }

  if (prefix === '50') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`text-gray-400 ${className}`}
        aria-hidden="true"
      >
        <path d="M4 10h16M4 14h16M7 18h10" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`text-gray-300 ${className}`}
      aria-hidden="true"
    >
      <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
    </svg>
  )
}

export default WeatherIcon
