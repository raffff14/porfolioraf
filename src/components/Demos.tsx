import { useEffect, useState, type CSSProperties } from 'react';
import { asset } from '../asset';

const peso = (n: number) => `₱${Math.round(n).toLocaleString('en-PH')}`;

// ---------------------------------------------------------------- Thistledown Hollow
const CROPS = ['tomato', 'sunflower', 'corn', 'strawberry'];
const RIPE = 4;
interface Plot {
  crop: number;
  stage: number;
  wet: boolean;
}

export function FarmDemo() {
  const [plots, setPlots] = useState<(Plot | null)[]>(() => Array.from({ length: 8 }, (_, i) => (i === 1 ? { crop: 1, stage: 2, wet: false } : i === 6 ? { crop: 0, stage: RIPE, wet: false } : null)));
  const [harvested, setHarvested] = useState(0);
  const growing = plots.some((p) => p && p.stage < RIPE);

  useEffect(() => {
    if (!growing) return;
    const timer = setInterval(() => setPlots((all) => all.map((p) => (p && p.stage < RIPE && Math.random() < 0.5 ? { ...p, stage: p.stage + 1, wet: false } : p))), 1400);
    return () => clearInterval(timer);
  }, [growing]);

  const tend = (i: number) => {
    const plot = plots[i];
    if (plot?.stage === RIPE) setHarvested((n) => n + 1);
    setPlots((all) =>
      all.map((p, j) => {
        if (j !== i) return p;
        if (!p) return { crop: Math.floor(Math.random() * CROPS.length), stage: 0, wet: false };
        return p.stage === RIPE ? null : { ...p, stage: p.stage + 1, wet: true };
      }),
    );
  };

  return (
    <div className="demo">
      <h3>Grow something</h3>
      <p>Pick a plot to plant a seed. Pick it again to water it, then harvest when it’s ripe.</p>
      <div className="plots">
        {plots.map((p, i) => (
          <button
            key={i}
            className="plot"
            onClick={() => tend(i)}
            aria-label={!p ? 'Empty plot. Plant a seed' : p.stage === RIPE ? `Ripe ${CROPS[p.crop]}. Harvest it` : `Growing ${CROPS[p.crop]}. Water it`}
            style={{ backgroundImage: `url("${asset('img/village/soil.png')}")`, backgroundPosition: p?.wet ? '100% 0' : '0 0' }}
          >
            {p && <span className={p.stage === RIPE ? 'crop ripe' : 'crop'} style={{ backgroundImage: `url("${asset('img/village/crops.png')}")`, backgroundPosition: `${(p.stage / 4) * 100}% ${(p.crop / 3) * 100}%` }} />}
          </button>
        ))}
      </div>
      <p role="status"><b>{harvested}</b> harvested</p>
    </div>
  );
}

// ---------------------------------------------------------------- Bigasan
const Sacks = ({ count }: { count: number }) => (
  <span className="sacks" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <svg key={i} viewBox="0 0 10 12" shapeRendering="crispEdges">
        <path fill="#5a3820" d="M3 0h4v1h1v1H7v1h1v1h1v1h1v6H9v1H1v-1H0V5h1V4h1V3h1V2H2V1h1z" />
        <path fill="#e8cf9a" d="M3 1h4v1H3zM3 3h4v1h1v1h1v5H8v1H2v-1H1V5h1V4h1z" />
        <path fill="#26652f" d="M3 6h4v3H3z" />
      </svg>
    ))}
  </span>
);

export function StockDemo() {
  const [stall, setStall] = useState(3);
  const [warehouse, setWarehouse] = useState(9);
  const [message, setMessage] = useState('Three sacks at the stall, nine in the warehouse.');

  const sell = () => {
    if (!stall) {
      setMessage('The stall is empty, so the sale is refused. Move a sack over first.');
      return;
    }
    setStall(stall - 1);
    setMessage('Sold one sack. Both phones show the new number.');
  };
  const move = () => {
    if (!warehouse) {
      setMessage('Nothing left in the warehouse. Time for a delivery.');
      return;
    }
    setStall(stall + 1);
    setWarehouse(warehouse - 1);
    setMessage('Moved one sack to the stall.');
  };
  const deliver = () => {
    setWarehouse(Math.min(20, warehouse + 5));
    setMessage(warehouse >= 20 ? 'The warehouse is full.' : 'Delivery recorded in the warehouse.');
  };

  return (
    <div className="demo">
      <h3>Run the store</h3>
      <div className="stock">
        <div><p>Stall: <b>{stall}</b></p><Sacks count={stall} /></div>
        <div><p>Warehouse: <b>{warehouse}</b></p><Sacks count={warehouse} /></div>
      </div>
      <p className="demo-buttons">
        <button className="wood" onClick={sell}>Sell a sack</button>
        <button className="wood" onClick={move}>Move one to the stall</button>
        <button className="wood" onClick={deliver}>Take a delivery</button>
      </p>
      <p role="status">{message}</p>
    </div>
  );
}

// ---------------------------------------------------------------- Fare Finder
const EXTRAS = [
  { id: 'return', label: 'The flight home', price: 2199 },
  { id: 'taxes', label: 'Taxes and fees', price: 3400 },
  { id: 'bag', label: 'A 20 kg bag each way', price: 1800 },
];

export function FareDemo() {
  const [chosen, setChosen] = useState<string[]>([]);
  const [nights, setNights] = useState(0);
  const total = 2199 + EXTRAS.filter((x) => chosen.includes(x.id)).reduce((sum, x) => sum + x.price, 0) + nights * 2600;

  return (
    <div className="demo">
      <h3>What does a 2,199 peso fare really cost?</h3>
      <p>Add what the advert leaves out. These are example prices.</p>
      <div className="options">
        {EXTRAS.map((x) => (
          <label key={x.id} className="tick">
            <input type="checkbox" checked={chosen.includes(x.id)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, x.id] : c.filter((id) => id !== x.id)))} />
            {x.label}
          </label>
        ))}
      </div>
      <label className="slider">
        <span>Nights to stay: <b>{nights}</b></span>
        <input type="range" min={0} max={7} value={nights} onChange={(e) => setNights(Number(e.target.value))} />
      </label>
      <p className="total" role="status">{peso(total)}{total > 2199 && <span> is {(total / 2199).toFixed(1)} times the advert</span>}</p>
    </div>
  );
}

// ---------------------------------------------------------------- Solar Bill
const WEATHER = { sunny: 4.6, cloudy: 2.2, rainy: 1.1 };
type Weather = keyof typeof WEATHER;

export function SolarDemo() {
  const [use, setUse] = useState(24);
  const [panels, setPanels] = useState(8);
  const [weather, setWeather] = useState<Weather>('sunny');
  const made = panels * 0.55 * WEATHER[weather] * 0.8;
  const bought = Math.max(0, use - made);
  const covered = Math.round(((use - bought) / use) * 100);

  return (
    <div className="demo">
      <h3>Guess the bill</h3>
      <p>A simple estimate at ₱12.50 per kWh, for a house with a battery.</p>
      <label className="slider">
        <span>Power used each day: <b>{use} kWh</b></span>
        <input type="range" min={6} max={50} value={use} onChange={(e) => setUse(Number(e.target.value))} />
      </label>
      <label className="slider">
        <span>Solar panels: <b>{panels}</b></span>
        <input type="range" min={0} max={20} value={panels} onChange={(e) => setPanels(Number(e.target.value))} />
      </label>
      <fieldset className="options">
        <legend>Weather</legend>
        {(Object.keys(WEATHER) as Weather[]).map((w) => (
          <label key={w} className="tick"><input type="radio" name="weather" checked={weather === w} onChange={() => setWeather(w)} />{w[0].toUpperCase() + w.slice(1)}</label>
        ))}
      </fieldset>
      <div className="meter" style={{ '--covered': `${covered}%` } as CSSProperties}><span>{covered}% from the sun</span></div>
      <p className="total" role="status">{peso(bought * 30 * 12.5)}<span> a month, instead of {peso(use * 30 * 12.5)}</span></p>
    </div>
  );
}
