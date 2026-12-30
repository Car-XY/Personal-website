// A King's Highway route marker beside the name.
export default function Wordmark() {
  return <a className="wordmark" href="/" aria-label="Cary Li, home">
    <svg viewBox="0 0 40 45" aria-hidden="true">
      <path d="M2.5 9Q20 4 37.5 9V28Q36 40 20 43.5Q4 40 2.5 28Z" fill="#f6f6f1" stroke="#14171a" strokeWidth="2.4"/>
      <path d="M13 9.5V5.5L16.5 7.5 20 3.5 23.5 7.5 27 5.5V9.5Z" fill="#14171a"/>
      <text x="20" y="31.5" textAnchor="middle" fontFamily="Overpass Variable, Arial, sans-serif" fontWeight="900" fontSize="17" fill="#14171a">CL</text>
    </svg>
    <span>Cary Li</span>
  </a>;
}
