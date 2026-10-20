import type { KeyboardEvent } from 'react';
import type { WorkoutFocus } from './workout-plan';
import { workoutFocusAreas } from './workout-plan';

// Coordinates follow the original 1536 × 1024 paired anatomy plate.
const muscleRegions: Record<WorkoutFocus, { front?: string; back?: string }> = {
  chest: {
    front: 'M434 239 Q469 218 510 245 Q514 276 509 326 Q472 338 432 315 Q416 282 434 239 Z M520 245 Q561 218 596 239 Q613 282 597 315 Q558 338 521 326 Q516 276 520 245 Z',
  },
  back: {
    back: 'M908 238 Q936 210 970 235 L1020 247 L1070 235 Q1104 210 1132 238 L1140 321 Q1125 375 1091 415 L1020 447 L949 415 Q915 375 900 321 Z',
  },
  shoulders: {
    front: 'M399 206 Q419 185 448 207 L435 266 Q410 280 389 253 Z M582 207 Q611 185 631 206 L641 253 Q620 280 595 266 Z',
    back: 'M850 205 Q875 183 907 207 L896 262 Q870 278 843 251 Z M1134 207 Q1166 183 1190 205 L1197 251 Q1170 278 1144 262 Z',
  },
  arms: {
    front: 'M396 257 Q416 265 433 281 L407 386 L378 463 Q364 478 347 465 L358 385 L376 302 Z M633 257 Q613 265 596 281 L622 386 L651 463 Q665 478 682 465 L671 385 L653 302 Z M347 459 Q364 468 379 463 L352 522 Q340 538 324 527 L318 513 Z M682 459 Q665 468 650 463 L677 522 Q689 538 705 527 L711 513 Z',
    back: 'M845 257 Q866 265 883 281 L857 386 L828 463 Q814 478 797 465 L808 385 L826 302 Z M1195 257 Q1174 265 1157 281 L1183 386 L1212 463 Q1226 478 1243 465 L1232 385 L1214 302 Z M797 459 Q814 468 829 463 L802 522 Q790 538 774 527 L768 513 Z M1243 459 Q1226 468 1211 463 L1238 522 Q1250 538 1266 527 L1272 513 Z',
  },
  core: {
    front: 'M448 323 Q482 336 511 329 Q516 390 508 476 Q478 499 449 477 Q437 394 448 323 Z M520 329 Q549 336 582 323 Q593 394 581 477 Q552 499 523 476 Q515 390 520 329 Z M438 333 Q450 346 452 394 L444 474 Q427 456 422 420 L427 365 Z M592 333 L603 365 L608 420 Q603 456 586 474 L578 394 Q580 346 592 333 Z',
  },
  glutes: {
    back: 'M947 421 Q982 439 1017 432 L1017 534 Q991 564 956 559 Q934 521 939 464 Z M1023 432 Q1058 439 1093 421 L1101 464 Q1106 521 1084 559 Q1049 564 1023 534 Z',
  },
  legs: {
    front: 'M413 548 Q450 560 500 553 L493 671 Q480 739 467 781 L427 771 Q410 713 407 657 Z M524 553 Q574 560 611 548 L617 657 Q614 713 597 771 L557 781 Q544 739 531 671 Z M428 777 Q447 788 467 781 L451 914 Q440 949 414 934 L408 901 Z M557 781 Q577 788 596 777 L616 901 L610 934 Q584 949 573 914 Z',
    back: 'M891 548 Q930 559 981 550 L978 667 Q961 735 945 781 L905 769 Q890 710 887 657 Z M1059 550 Q1110 559 1149 548 L1153 657 Q1150 710 1135 769 L1095 781 Q1079 735 1062 667 Z M906 776 Q925 787 945 781 L929 912 Q918 947 892 932 L886 900 Z M1095 781 Q1115 787 1134 776 L1154 900 L1148 932 Q1122 947 1111 912 Z',
  },
};

export function BodyMap({ values, selected, onSelect, back = false }: {
  values: Partial<Record<WorkoutFocus, number>>;
  selected?: WorkoutFocus;
  onSelect?: (focus: WorkoutFocus) => void;
  back?: boolean;
}) {
  const max = Math.max(1, ...Object.values(values).map(value => value || 0));
  const viewBox = back ? '780 0 580 1024' : '220 0 560 1024';

  function handleKeyDown(event: KeyboardEvent<SVGPathElement>, focus: WorkoutFocus) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(focus);
    }
  }

  return <svg viewBox={viewBox} className="workout-body-map" role={onSelect ? 'group' : 'img'} aria-label={back ? 'Mapa muscular anatômico de costas' : 'Mapa muscular anatômico de frente'}>
    <image href="/workouts/muscle-atlas-pair.png" x="0" y="0" width="1536" height="1024" className="workout-body-art" aria-hidden="true" />
    {workoutFocusAreas.filter(area => muscleRegions[area.value][back ? 'back' : 'front']).map(area => {
      const amount = values[area.value] || 0;
      const opacity = amount > 0 ? .12 + .52 * amount / max : .035;
      return <path
        key={area.value}
        d={muscleRegions[area.value][back ? 'back' : 'front']}
        fill="var(--mineral)"
        fillOpacity={opacity}
        stroke={selected === area.value ? 'var(--gold,#f2ce63)' : 'var(--line)'}
        strokeWidth={selected === area.value ? 7 : 2}
        strokeLinejoin="round"
        role={onSelect ? 'button' : undefined}
        tabIndex={onSelect ? 0 : undefined}
        aria-label={`${area.label}: ${amount}`}
        onClick={() => onSelect?.(area.value)}
        onKeyDown={event => handleKeyDown(event, area.value)}
      ><title>{area.label}: {amount}</title></path>;
    })}
  </svg>;
}
