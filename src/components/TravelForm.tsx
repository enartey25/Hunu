import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Bus, Car, Minus, Pencil, Plane, Plus } from 'lucide-react';
import { TravelPlace, loadWorldPlaces, nearestPlace, suggestPlaces } from '../engine/travelPlaces';
import { Trip, routeLabel, tripQuery } from '../engine/tripParser';

export type TravelMode = 'flight' | 'bus' | 'car';

const MODES: { value: TravelMode; label: string; Icon: typeof Plane; action: string }[] = [
  { value: 'flight', label: 'Flights', Icon: Plane, action: 'Search flights' },
  { value: 'bus', label: 'Bus', Icon: Bus, action: 'Search buses' },
  { value: 'car', label: 'Car hire', Icon: Car, action: 'Find a car' }
];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** A place field: type a city or airport code, pick from the list. */
const PlacePicker: React.FC<{
  label: string;
  value: TravelPlace | undefined;
  onChange: (p: TravelPlace | undefined) => void;
  ghanaOnly: boolean;
  worldReady: boolean;
  invalid?: boolean;
}> = ({ label, value, onChange, ghanaOnly, worldReady, invalid }) => {
  const id = useId();
  const [text, setText] = useState(value?.name || '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // A picked place shows its name; typing over it keeps what was typed.
  useEffect(() => {
    if (value) setText(value.name);
  }, [value]);
  // worldReady re-runs the suggestions once every city has loaded.
  const options = useMemo(() => (open ? suggestPlaces(text, 8, ghanaOnly) : []), [text, open, ghanaOnly, worldReady]);
  useEffect(() => setActive(0), [text]);

  const pick = (p: TravelPlace) => {
    onChange(p);
    setText(p.name);
    setOpen(false);
  };

  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className="block text-xs font-semibold text-on-sign mb-1">
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open && options.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={ghanaOnly ? 'Town' : 'City or airport'}
        className="field"
        value={text}
        onFocus={(e) => {
          setOpen(true);
          e.target.select();
        }}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          if (value) onChange(undefined);
        }}
        onBlur={() => {
          setOpen(false);
          // A typed name that is exactly one place picks it.
          if (!value && options[0] && options[0].name.toLowerCase() === text.trim().toLowerCase()) pick(options[0]);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, options.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && open && options[active]) {
            e.preventDefault();
            pick(options[active]);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open && options.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="place-list" aria-label={label}>
          {options.map((p, i) => (
            <li
              key={`${p.iata || p.name}-${p.country}`}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="min-w-0 truncate">
                <span className="font-semibold">{p.name}</span>
                <span className="place-country">, {p.country}</span>
              </span>
              {p.iata && !ghanaOnly && <span className="fig place-code">{p.iata}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/**
 * Travel search: flights, buses or car hire, as a form rather than a sentence. It writes
 * the exact search (tripQuery), so the fares, date strip and route watching are the same
 * as a typed trip.
 */
export const TravelForm: React.FC<{
  home?: { latitude: number; longitude: number };
  /** The trip the current search was read as, to start the form from. */
  current?: Trip;
  onSearch: (query: string) => void;
}> = ({ home, current, onSearch }) => {
  const start = useRef(nearestPlace(home?.latitude ?? 5.6037, home?.longitude ?? -0.187));
  const [mode, setMode] = useState<TravelMode>(current?.mode || 'flight');
  const [from, setFrom] = useState<TravelPlace | undefined>(current?.from || start.current);
  const [to, setTo] = useState<TravelPlace | undefined>(current?.mode === 'car' ? undefined : current?.to);
  const [pickUp, setPickUp] = useState<TravelPlace | undefined>(current?.mode === 'car' ? current.to : start.current);
  const [date, setDate] = useState(current?.date?.length === 10 ? current.date : '');
  const [back, setBack] = useState(current?.returnDate?.length === 10 ? current.returnDate : '');
  const [people, setPeople] = useState(current?.passengers || 1);
  const [driver, setDriver] = useState(!!current?.withDriver);
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState(!current);
  const [worldReady, setWorldReady] = useState(false);
  // Swapping remounts both pickers, so each shows the other's place.
  const [swaps, setSwaps] = useState(0);

  useEffect(() => {
    let live = true;
    loadWorldPlaces().then(() => live && setWorldReady(true)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const meta = MODES.find((m) => m.value === mode)!;
  const ghanaOnly = mode === 'bus';
  const car = mode === 'car';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (car) {
      if (!pickUp) return setError('Pick the city where you collect the car from the list.');
      if (date && back && back < date) return setError('The drop-off day is before the pick-up day.');
    } else {
      if (!from || !to) return setError(`Pick ${!from ? 'where you leave from' : 'where you are going'} from the list.`);
      if (from === to) return setError('Leaving from and going to are the same place.');
      if (ghanaOnly && !(from.ghana && to.ghana)) return setError('Buses run between towns in Ghana. Switch to Flights for anywhere else.');
      if (mode === 'flight' && (!from.iata || !to.iata)) return setError(`${!from.iata ? from.name : to!.name} has no airport. Pick the nearest city with one.`);
      if (date && back && back < date) return setError('The return day is before the day you leave.');
    }
    setError(undefined);
    setEditing(false);
    const place = car ? pickUp! : to!;
    onSearch(
      tripQuery({
        mode,
        from: car ? place : from!,
        to: place,
        date: date || undefined,
        returnDate: back || undefined,
        passengers: car ? 1 : people,
        withDriver: car && driver
      })
    );
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
    setSwaps((n) => n + 1);
  };

  const dayText = (iso?: string) =>
    iso && iso.length === 10 ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : undefined;

  // After a search the form folds to one line, so the fares stay in view (the popup is 640px tall).
  if (!editing && current) {
    const Icon = current.mode === 'bus' ? Bus : current.mode === 'car' ? Car : Plane;
    const when = [dayText(current.date) || (current.date ? current.date : 'Any date'), dayText(current.returnDate) && `back ${dayText(current.returnDate)}`].filter(Boolean).join(', ');
    const who = current.mode === 'car' ? (current.withDriver ? 'with a driver' : '') : `${current.passengers} traveller${current.passengers > 1 ? 's' : ''}`;
    return (
      <div className="mt-2.5 flex items-center gap-2.5 min-h-[38px]">
        <span className="pic" aria-hidden>
          <Icon />
        </span>
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block font-bold text-[15px] truncate">{routeLabel(current)}</span>
          <span className="block text-[13px] text-on-sign truncate">{[when, who].filter(Boolean).join(' · ')}</span>
        </p>
        <button type="button" className="btn shrink-0" onClick={() => setEditing(true)}>
          <Pencil aria-hidden />
          Change
        </button>
      </div>
    );
  }

  return (
    <form className="mt-2.5 space-y-2.5" onSubmit={submit} aria-label="Travel search" noValidate>
      <div className="seg lg:max-w-[460px]" role="group" aria-label="Travel by">
        {MODES.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => {
              setMode(value);
              setError(undefined);
            }}
          >
            <Icon aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {/* Narrow: places, then days, then the button. Wide: one row, button at its end. */}
      <div className="space-y-2.5 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_auto] lg:items-end lg:gap-2.5">
        {car ? (
          <PlacePicker label="Pick up in" value={pickUp} onChange={setPickUp} ghanaOnly={false} worldReady={worldReady} invalid={!!error && !pickUp} />
        ) : (
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5">
            <PlacePicker key={`from-${swaps}`} label="From" value={from} onChange={setFrom} ghanaOnly={ghanaOnly} worldReady={worldReady} invalid={!!error && !from} />
            <button type="button" className="btn btn-clear btn-icon mb-px" onClick={swap} aria-label="Swap from and to" title="Swap">
              <ArrowLeftRight />
            </button>
            <PlacePicker key={`to-${swaps}`} label="To" value={to} onChange={setTo} ghanaOnly={ghanaOnly} worldReady={worldReady} invalid={!!error && !to} />
          </div>
        )}

        <div className="grid grid-cols-2 min-[400px]:grid-cols-[1fr_1fr_auto] items-end gap-1.5">
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-on-sign mb-1">{car ? 'Pick-up day' : 'Leave'}</span>
            <input type="date" className="field" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-on-sign mb-1 truncate">
              {car ? 'Drop-off day' : 'Return'} <span className="font-normal max-[479px]:sr-only">(optional)</span>
            </span>
            <input type="date" className="field" min={date || today()} value={back} onChange={(e) => setBack(e.target.value)} />
          </label>
          {car ? (
            <label className="flex items-center gap-2 min-h-[34px] text-[13px] font-semibold col-span-2 min-[400px]:col-span-1">
              <input type="checkbox" className="check" checked={driver} onChange={(e) => setDriver(e.target.checked)} />
              With a driver
            </label>
          ) : (
            <div className="col-span-2 min-[400px]:col-span-1">
              <span id="travellers-label" className="block text-xs font-semibold text-on-sign mb-1">
                Travellers
              </span>
              <div className="stepper" role="group" aria-labelledby="travellers-label">
                <button type="button" onClick={() => setPeople((n) => Math.max(1, n - 1))} disabled={people <= 1} aria-label="One fewer traveller">
                  <Minus />
                </button>
                <output className="fig" aria-live="polite">
                  {people}
                </output>
                <button type="button" onClick={() => setPeople((n) => Math.min(9, n + 1))} disabled={people >= 9} aria-label="One more traveller">
                  <Plus />
                </button>
              </div>
            </div>
          )}
        </div>

        <button type="submit" className="btn btn-ink w-full lg:w-auto lg:px-5 min-h-[38px]! text-[14px]!">
          {meta.action}
          <ArrowRight aria-hidden />
        </button>
      </div>

      {error && (
        <p className="text-[13px] font-semibold text-on-sign" role="alert">
          {error}
        </p>
      )}
    </form>
  );
};
