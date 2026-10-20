import type { KeyboardEvent } from 'react';
import type { WorkoutFocus } from './workout-plan';
import { workoutFocusAreas } from './workout-plan';

// Coordinates follow the original 1536 × 1024 paired anatomy plate.
const muscleRegions: Record<WorkoutFocus, { front?: string; back?: string }> = {
  chest: {
    front: 'M437 244 Q468 225 505 247 L509 273 Q505 305 498 321 Q466 330 439 311 Q426 282 437 244 Z M531 247 Q568 225 599 244 Q610 282 597 311 Q570 330 538 321 Q531 305 527 273 Z',
  },
  back: {
    back: 'M1018 197 Q1006 221 987 235 L970 248 Q981 258 994 265 L1018 286 L1042 265 Q1055 258 1066 248 L1049 235 Q1030 221 1018 197 Z M946 280 Q961 270 976 279 Q991 292 1001 318 L1008 359 Q989 348 970 340 Q952 324 946 302 Z M1090 280 Q1075 270 1060 279 Q1045 292 1035 318 L1028 359 Q1047 348 1066 340 Q1084 324 1090 302 Z',
  },
  shoulders: {
    front: 'M399 206 Q419 185 448 207 L435 266 Q410 280 389 253 Z M582 207 Q611 185 631 206 L641 253 Q620 280 595 266 Z',
    back: 'M850 205 Q875 183 907 207 L896 262 Q870 278 843 251 Z M1134 207 Q1166 183 1190 205 L1197 251 Q1170 278 1144 262 Z',
  },
  arms: {
    front: 'M390 273 Q405 277 423 291 L411 348 Q404 377 389 398 Q375 384 376 354 Q378 311 390 273 Z M641 273 Q626 277 608 291 L620 348 Q627 377 642 398 Q656 384 655 354 Q653 311 641 273 Z M385 408 Q398 404 407 392 Q402 426 389 461 Q379 484 364 489 Q358 475 365 450 Z M646 408 Q633 404 624 392 Q629 426 642 461 Q652 484 667 489 Q673 475 666 450 Z',
    back: 'M839 273 Q854 277 872 291 L860 348 Q853 377 838 398 Q824 384 825 354 Q827 311 839 273 Z M1197 273 Q1182 277 1164 291 L1176 348 Q1183 377 1198 398 Q1212 384 1211 354 Q1209 311 1197 273 Z M834 408 Q847 404 856 392 Q851 426 838 461 Q828 484 813 489 Q807 475 814 450 Z M1202 408 Q1189 404 1180 392 Q1185 426 1198 461 Q1208 484 1223 489 Q1229 475 1222 450 Z',
  },
  core: {
    front: 'M448 323 Q482 336 511 329 Q516 390 508 476 Q478 499 449 477 Q437 394 448 323 Z M520 329 Q549 336 582 323 Q593 394 581 477 Q552 499 523 476 Q515 390 520 329 Z M438 333 Q450 346 452 394 L444 474 Q427 456 422 420 L427 365 Z M592 333 L603 365 L608 420 Q603 456 586 474 L578 394 Q580 346 592 333 Z',
  },
  glutes: {
    back: 'M947 421 Q982 439 1017 432 L1017 534 Q991 564 956 559 Q934 521 939 464 Z M1023 432 Q1058 439 1093 421 L1101 464 Q1106 521 1084 559 Q1049 564 1023 534 Z',
  },
  legs: {
    front: 'M425 568 Q442 578 460 574 Q459 607 451 642 Q444 681 429 713 Q417 687 416 649 Q416 601 425 568 Z M467 574 Q484 578 501 568 Q508 601 504 641 Q500 681 485 713 Q470 681 463 642 Q460 607 467 574 Z M430 778 Q442 782 454 777 Q450 806 443 840 Q436 870 424 894 Q414 879 416 849 Q418 810 430 778 Z M559 777 Q571 782 583 778 Q595 810 597 849 Q599 879 589 894 Q577 870 570 840 Q563 806 559 777 Z',
    back: 'M898 570 Q925 580 953 574 Q968 582 977 601 Q970 650 952 691 Q942 713 928 724 Q909 709 900 674 Q891 624 898 570 Z M1083 574 Q1111 580 1138 570 Q1145 624 1136 674 Q1127 709 1108 724 Q1094 713 1084 691 Q1066 650 1059 601 Q1068 582 1083 574 Z M905 780 Q922 787 939 779 Q934 808 928 836 Q922 867 910 889 Q896 879 895 850 Q895 814 905 780 Z M1097 779 Q1114 787 1131 780 Q1141 814 1141 850 Q1140 879 1126 889 Q1114 867 1108 836 Q1102 808 1097 779 Z',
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
      const opacity = amount > 0 ? .08 + .22 * amount / max : .02;
      return <path
        key={area.value}
        d={muscleRegions[area.value][back ? 'back' : 'front']}
        fill="var(--mineral)"
        fillOpacity={opacity}
        stroke={selected === area.value ? 'var(--gold,#f2ce63)' : 'none'}
        strokeWidth={selected === area.value ? 4 : 0}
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
