import React from 'react';
import {
  Gamepad2, Library, Search, Settings, ArrowRight, ArrowUpDown, ArrowUp, ArrowDown,
  Trophy, X, Minus, Square, Copy, Check, TriangleAlert, LockOpen, Upload, Code,
  Languages, Info, Save, Palette, Sun, Moon, ChevronLeft, ChevronRight, Menu,
  PanelLeftOpen, Pencil, Trash2, Mouse, Server, RefreshCw, Bug, Tag, Folder,
  AArrowDown, Type, AArrowUp, Eye, EyeOff, List, LayoutGrid, Power
} from 'lucide-react';

interface IconProps {
  className?: string;
  style?: React.CSSProperties;
}

type LucideIconComponent = React.ComponentType<any>;

const from = (Icon: LucideIconComponent): React.FC<IconProps> => (props) => {
  return <Icon width="1em" height="1em" {...props} />;
};

export const GameIcon = from(Gamepad2);
export const LibraryIcon = from(Library);
export const SearchIcon = from(Search);
export const SettingsIcon = from(Settings);
export const ArrowRightIcon = from(ArrowRight);
export const SortIcon = from(ArrowUpDown);
export const SortAscendingIcon = from(ArrowUp);
export const SortDescendingIcon = from(ArrowDown);
export const PlatinumIcon = from(Trophy);
export const CloseIcon = from(X);
export const MinimizeIcon = from(Minus);
export const MaximizeIcon = from(Square);
export const RestoreIcon = from(Copy);
export const TrophyIcon = from(Trophy);
export const CheckIcon = from(Check);
export const WarningIcon = from(TriangleAlert);
export const LockIcon = from(LockOpen);
export const ExportIcon = from(Upload);
export const ApiIcon = from(Code);
export const LanguageIcon = from(Languages);
export const InfoIcon = from(Info);
export const SaveIcon = from(Save);
export const PaletteIcon = from(Palette);
export const LightModeIcon = from(Sun);
export const DarkModeIcon = from(Moon);
export const ChevronLeftIcon = from(ChevronLeft);
export const ChevronRightIcon = from(ChevronRight);
export const MenuIcon = from(Menu);
export const MenuOpenIcon = from(PanelLeftOpen);
export const EditIcon = from(Pencil);
export const DeleteIcon = from(Trash2);
export const MouseIcon = from(Mouse);
export const SteamIcon = from(Server);
export const HydraIcon: React.FC<IconProps> = (props) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="70 66 332 316"
    width="1em"
    height="1em"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M165.5 77.5a4.93 4.93 0 0 1 3 .5 154 154 0 0 0 18 11q4.656 5.363 5 12.5-7.852-.998-14.5 3a1948 1948 0 0 0-3.5-15 358 358 0 0 1-8-12M291.5 77.5q1.314-.195 2 1a151 151 0 0 0-8.5 12 102 102 0 0 1-2.5 14q-6.939-3.606-15-4 2.112-6.45 6-12a122 122 0 0 0 18-11" />
    <path d="M170.5 106.5q-.271 7.755 1 16-2.847 6.848-9 11a142 142 0 0 1-6-12q7.116-7.61 14-15" />
    <path d="M186.5 106.5a266 266 0 0 1 45 6q15.045-2.453 28-6a163 163 0 0 0 17.5 0q2.609 3.362 6.5 5 3.052-1.645 4-5l14 15a276 276 0 0 0-5.5 12l-7-6q-2.25 1.25-3.5 3.5l3.5 3.5q1.37-1.73 2.5.5-1.137 2.046 1.5 3.5 5.367 3.58 10.5 10a744 744 0 0 1-8.5 20q.231 20.325 3 41L285.5 222a187 187 0 0 0-17 6q.686.621 1 1.5-5.521 14.172 0 28.5-2.305 15.443-11 28l-8 4a361 361 0 0 1-38 0 54 54 0 0 0-9-4 101.7 101.7 0 0 1-11-28 81.5 81.5 0 0 0 4-16q-2.269-3.171-1-6.5l-2-3q1.122-2.874 0-6a5172 5172 0 0 1-17-4.5 101.6 101.6 0 0 0-11.5-12.5 438 438 0 0 1 3.5-36 143.5 143.5 0 0 0-10-25 395 395 0 0 1 17.5-16q.254-10.037 1.5-20a61 61 0 0 0 9-6" />
    <path d="M104.5 135.5q9.003.613 18 1.5a193 193 0 0 0 18.5 13.5 410 410 0 0 1 19.5 39 362 362 0 0 0-4 14q-5.942-1.096-10.5-5-6.765-18.993-19.5-36a125.3 125.3 0 0 0-19.5-7 130 130 0 0 0-16 11q-4.534 17.172 9.5 27.5 9.478 2.386 19-.5a71 71 0 0 0 9-11 4.46 4.46 0 0 1 2 1.5q-3.264 5.266-4.5 11.5a110.6 110.6 0 0 1-12.5 12.5 96.7 96.7 0 0 1-24 1 138 138 0 0 0-9.5-5.5q-.616-8.499-2.5-17.5a164 164 0 0 1 14-39.5 145 145 0 0 0 13-11M337.5 135.5a84.6 84.6 0 0 0 17 .5q9.79 5.791 15.5 15.5 7.702 17.103 11.5 34.5a194 194 0 0 1-3.5 17.5q-10.71 8.653-24.5 5.5a34.8 34.8 0 0 1-10-2 85.4 85.4 0 0 0-10.5-11.5q-.883-5.096-4-9-1.171-2.166.5-4a9360 9360 0 0 0 10 11 1222 1222 0 0 0 16.5 3l11-11a52.8 52.8 0 0 0 1-19 130 130 0 0 0-16-11 97 97 0 0 0-19.5 7 167.2 167.2 0 0 0-20.5 37 24.3 24.3 0 0 1-9.5 4 61 61 0 0 1-3-13.5q7.061-20.844 19-39.5a212 212 0 0 0 19-15" />
    <path d="M114.5 222.5a72.4 72.4 0 0 1 12 .5 389 389 0 0 1 47.5 17.5 189 189 0 0 0 14-7q1.97 2.654 2.5 6a71.3 71.3 0 0 0-4.5 16 45.9 45.9 0 0 1-14 6 640 640 0 0 1-26.5-10.5 721 721 0 0 1-24.5-5.5 105 105 0 0 0-25 11 1270 1270 0 0 0-5.5 24.5 476 476 0 0 1 16 15.5q10.52 1.375 20.5 1a149 149 0 0 0 13-16l1-21q10.683 17.02 7 37a1016 1016 0 0 0-18.5 21.5 100.4 100.4 0 0 1-16 4.5 403 403 0 0 1-19.5-14 172 172 0 0 0-10-21 116.6 116.6 0 0 0-6.5-17.5q1.5-3.136-2-5-.2-11.66 2.5-23.5.244-3.264 2.5-5.5a111 111 0 0 0 14-11q10.337-1.068 20-3.5M337.5 222.5a692 692 0 0 1 33 3.5 160 160 0 0 1 15.5 14.5 134 134 0 0 1 2 23 252 252 0 0 1-18 46 195 195 0 0 0-19 14 53.9 53.9 0 0 1-17.5-5.5 157 157 0 0 0-17.5-19.5q.403-11.885 1-24 2.946-6.97 6-14l1.5 1.5q-1.965 9.666 0 19.5a91 91 0 0 0 12 15.5q10.5 1 21 0a192 192 0 0 0 16-17 178 178 0 0 1-4.5-22.5q-11.985-7.989-26-12a434 434 0 0 1-24.5 5.5 629 629 0 0 1-26.5 10.5q-7.963-1.86-14.5-6.5l1-1a142 142 0 0 1-3.5-10.5q-1.355-5.3 1-10 7.522 3.513 15 7a258 258 0 0 0 23.5-10.5 194 194 0 0 0 23-7.5" />
    <path d="M189.5 272.5h3q2.195 5.407 4.5 11 1.665 2.614 4.5 4a348 348 0 0 0-29.5 28 10.3 10.3 0 0 0-1.5 4q1.32 7.485 2.5 15a101.6 101.6 0 0 0 11.5 12.5 64.2 64.2 0 0 0 16 0 161 161 0 0 1 11-10.5q2.928-15.99-3-31l1-1a36 36 0 0 1 8.5 5 32.5 32.5 0 0 0 3 7 542 542 0 0 1 2.5 24 57.4 57.4 0 0 1-3.5 13 163 163 0 0 0-10.5 11l-18 6a397 397 0 0 0-24-11.5q-22.788-22.436-11.5-52.5a199 199 0 0 0 13-20 389 389 0 0 1 20.5-14M273.5 272.5a96.8 96.8 0 0 1 23.5 15l13 20a205 205 0 0 0 4.5 21.5 178 178 0 0 0-5.5 16.5 94 94 0 0 0-10 13 628 628 0 0 0-25 12 267 267 0 0 0-17.5-5.5q-7.53-6.992-13-14a3.65 3.65 0 0 0 1-1.5 93 93 0 0 0-3-9 489 489 0 0 1 4.5-28q4.06-6.638 11.5-7.5-5.73 15.188-3.5 31.5a78 78 0 0 1 10.5 10.5 72.5 72.5 0 0 0 17 0 86 86 0 0 1 10.5-11.5 84.6 84.6 0 0 0 3-18 165.4 165.4 0 0 0-31.5-29.5q7.053-6.327 10-15.5" />
  </svg>
);
export const UpdateIcon = from(RefreshCw);
export const BugIcon = from(Bug);
export const TagIcon = from(Tag);
export const FolderIcon = from(Folder);
export const TextDecreaseIcon = from(AArrowDown);
export const TextFieldsIcon = from(Type);
export const TextIncreaseIcon = from(AArrowUp);
export const VisibilityIcon = from(Eye);
export const VisibilityOffIcon = from(EyeOff);
export const GridViewIcon = from(LayoutGrid);
export const ListViewIcon = from(List);
export const PowerIcon = from(Power);

export const GithubIcon: React.FC<IconProps> = (props) => (
  <svg
    {...props}
    viewBox="0 0 24 24"
    xmlns="http://www.w3.org/2000/svg"
    fill="currentColor"
    width="1em"
    height="1em"
    aria-hidden="true"
  >
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

export const SteamBrandIcon: React.FC<IconProps> = (props) => (
  <svg
    {...props}
    viewBox="0 0 32 32"
    xmlns="http://www.w3.org/2000/svg"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M18.102 12.129c0-0 0-0 0-0.001 0-1.564 1.268-2.831 2.831-2.831s2.831 1.268 2.831 2.831c0 1.564-1.267 2.831-2.831 2.831-0 0-0 0-0.001 0h0c-0 0-0 0-0.001 0-1.563 0-2.83-1.267-2.83-2.83 0-0 0-0 0-0.001v0zM24.691 12.135c0-2.081-1.687-3.768-3.768-3.768s-3.768 1.687-3.768 3.768c0 2.081 1.687 3.768 3.768 3.768v0c2.080-0.003 3.765-1.688 3.768-3.767v-0zM10.427 23.76l-1.841-0.762c0.524 1.078 1.611 1.808 2.868 1.808 1.317 0 2.448-0.801 2.93-1.943l0.008-0.021c0.155-0.362 0.246-0.784 0.246-1.226 0-1.757-1.424-3.181-3.181-3.181-0.405 0-0.792 0.076-1.148 0.213l0.022-0.007 1.903 0.787c0.852 0.364 1.439 1.196 1.439 2.164 0 1.296-1.051 2.347-2.347 2.347-0.324 0-0.632-0.066-0.913-0.184l0.015 0.006zM15.974 1.004c-7.857 0.001-14.301 6.046-14.938 13.738l-0.004 0.054 8.038 3.322c0.668-0.462 1.495-0.737 2.387-0.737 0.001 0 0.002 0 0.002 0h-0c0.079 0 0.156 0.005 0.235 0.008l3.575-5.176v-0.074c0.003-3.12 2.533-5.648 5.653-5.648 3.122 0 5.653 2.531 5.653 5.653s-2.531 5.653-5.653 5.653h-0.131l-5.094 3.638c0 0.065 0.005 0.131 0.005 0.199 0 0.001 0 0.002 0 0.003 0 2.342-1.899 4.241-4.241 4.241-2.047 0-3.756-1.451-4.153-3.38l-0.005-0.027-5.755-2.383c1.841 6.345 7.601 10.905 14.425 10.905 8.281 0 14.994-6.713 14.994-14.994s-6.713-14.994-14.994-14.994c-0 0-0.001 0-0.001 0h0z" />
  </svg>
);

export const RetroAchievementsIcon: React.FC<IconProps> = (props) => (
  <svg
    {...props}
    viewBox="0 0 20 20"
    xmlns="http://www.w3.org/2000/svg"
    fill="currentColor"
    aria-hidden="true"
  >
    <g transform="translate(-73.504 -120.06)">
      <g transform="matrix(.35278 0 0 -.35278 -4.3083 326.78)">
        <g aria-label="RA" transform="matrix(1.1293 0 0 -1.1092 -28.246 -45.784)">
          <path d="m220.57-553.59h11.73q1.89 0 3.12 1.14 1.26 1.14 1.26 3.45 0 0.99-0.33 1.86-0.33 0.84-0.93 1.47-0.57 0.63-1.38 0.99t-1.74 0.36h-0.99l8.55 15.03h-4.29l-5.94-10.29v10.29h-3.99v-19.17h6.51q0.24 0 0.36-0.18 0.15-0.18 0.15-0.39t-0.15-0.36q-0.12-0.18-0.36-0.18h-7.59v20.28h-3.99zm12.66 10.26q0.87-0.06 1.68-0.51 0.84-0.45 1.47-1.2t1.02-1.74q0.39-1.02 0.39-2.22 0-1.23-0.39-2.28t-1.11-1.8-1.74-1.17q-0.99-0.42-2.25-0.42h-11.73v-4.05h11.73q1.98 0 3.72 0.75t3.03 2.07 2.01 3.09q0.75 1.77 0.75 3.81 0 2.58-0.87 4.47-0.87 1.86-2.37 3l6.84 12.24h-4.08z" />
          <path d="m252.84-532.8h12.45l-7.62-21.15q-0.09-0.3-0.54-0.54t-0.87-0.24q-0.48 0-0.9 0.24-0.39 0.24-0.48 0.54l-8.67 24.66h-3.99l9.27-26.16q0.21-0.63 0.6-1.2 0.39-0.6 0.96-1.05 0.6-0.48 1.38-0.75 0.81-0.27 1.83-0.27t1.8 0.27 1.35 0.75q0.6 0.45 0.99 1.05 0.39 0.57 0.63 1.2l9.27 26.16h-17.46zm0-1.08v-1.14l-1.92 5.73h-3.63l8.25-23.91q0.06-0.18 0.27-0.3 0.24-0.15 0.45-0.15t0.45 0.15q0.24 0.12 0.3 0.3l6.84 19.32zm3.42-11.13-2.4 7.56h4.89z" />
        </g>
      </g>
    </g>
  </svg>
);

export const XboxIcon: React.FC<IconProps> = (props) => (
  <svg
    {...props}
    viewBox="0 0 24 24"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path d="M4.102 21.033A11.947 11.947 0 0 0 12 24a11.96 11.96 0 0 0 7.902-2.967c1.877-1.912-4.316-8.709-7.902-11.417-3.582 2.708-9.779 9.505-7.898 11.417zm11.16-14.406c2.5 2.961 7.484 10.313 6.076 12.912A11.942 11.942 0 0 0 24 12.004a11.95 11.95 0 0 0-3.57-8.536s-.027-.022-.082-.042a.14.14 0 0 0-.084-.017c-.456.008-1.955.442-5.002 3.218zm-6.524 0C5.69 3.851 4.192 3.417 3.736 3.409a.14.14 0 0 0-.084.017c-.055.02-.082.042-.082.042A11.95 11.95 0 0 0 0 12.004a11.94 11.94 0 0 0 2.662 7.535c-1.408-2.599 3.576-9.951 6.076-12.912zM12 3.734S9.532 1.987 6.84 1.244c0 0-.114-.04-.35-.04A11.94 11.94 0 0 1 12 0c2.01 0 3.904.496 5.51 1.204-.236 0-.35.04-.35.04-2.692.743-5.16 2.49-5.16 2.49z" />
  </svg>
);

export const TwitterIcon: React.FC<IconProps> = (props) => (
  <svg
    {...props}
    viewBox="0 0 16 16"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path d="M12.6.75h2.454l-5.36 6.142L16 15.25h-4.937l-3.867-5.07-4.425 5.07H.316l5.733-6.57L0 .75h5.063l3.495 4.633L12.602.75Zm-1.148 13.125h1.22l-7.48-10.74h-1.353l7.613 10.74Z" />
  </svg>
);

export const BrazilFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700" aria-hidden="true">
    <rect width="1000" height="700" fill="#009c3b" />
    <path d="M500 66.5L140 350l360 283.5L860 350z" fill="#ffdf00" />
    <circle cx="500" cy="350" r="171.5" fill="#002776" />
  </svg>
);

export const UsaFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 400" aria-hidden="true">
    <path fill="#be123c" d="M0 0h760v400H0z" />
    <path fill="#fff" d="M0 40h760v40H0zm0 80h760v40H0zm0 80h760v40H0zm0 80h760v40H0z" />
    <path fill="#0a3161" d="M0 0h395v240H0z" />
  </svg>
);

export const FranceFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" aria-hidden="true">
    <rect width="900" height="600" fill="#fff" />
    <rect width="300" height="600" fill="#002654" />
    <rect x="600" width="300" height="600" fill="#ce1126" />
  </svg>
);

export const ItalyFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 1000" aria-hidden="true">
    <rect width="1500" height="1000" fill="#009246" />
    <rect width="500" height="1000" x="500" fill="#fff" />
    <rect width="500" height="1000" x="1000" fill="#ce2b37" />
  </svg>
);

export const ChinaFlagIcon: React.FC<IconProps> = (props) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 55.2 38.4"
    aria-hidden="true"
  >
    <g>
      <path
        className="st0"
        fill="#DE2910"
        d="M3.01,0h49.17c1.66,0.01,3.01,1.37,3.01,3.03v32.33c0,1.66-1.35,3.02-3.01,3.03L3,38.4
           c-1.65-0.02-3-1.38-3-3.03V3.03C0,1.37,1.35,0.01,3.01,0L3.01,0z"
      />
      <polygon
        className="st1"
        fill="#FFDE00"
        points="8.4,3.84 11.79,14.26 2.92,7.82 13.88,7.82 5.01,14.26 8.4,3.84"
      />
      <polygon
        className="st1"
        fill="#FFDE00"
        points="18.75,2.07 18.43,5.71 16.55,2.58 19.91,4.01 16.35,4.83 18.75,2.07"
      />
      <polygon
        className="st1"
        fill="#FFDE00"
        points="23.22,6.34 21.51,9.57 20.99,5.96 23.54,8.58 19.94,7.95 23.22,6.34"
      />
      <polygon
        className="st1"
        fill="#FFDE00"
        points="23.64,12.78 20.77,15.03 21.77,11.52 23.02,14.95 19.99,12.91 23.64,12.78"
      />
      <polygon
        className="st1"
        fill="#FFDE00"
        points="18.68,15.48 18.51,19.13 16.5,16.08 19.92,17.37 16.4,18.34 18.68,15.48"
      />
    </g>
  </svg>
);

export const JapanFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" aria-hidden="true">
    <rect width="900" height="600" fill="#fff" />
    <circle cx="450" cy="300" r="180" fill="#bc002d" />
  </svg>
);

export const RussiaFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" aria-hidden="true">
    <rect width="900" height="200" fill="#fff" />
    <rect width="900" height="200" y="200" fill="#0039a6" />
    <rect width="900" height="200" y="400" fill="#d52b1e" />
  </svg>
);

export const UkraineFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" aria-hidden="true">
    <rect width="1200" height="400" fill="#005bbb" />
    <rect width="1200" height="400" y="400" fill="#ffd500" />
  </svg>
);

export const PolandFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" aria-hidden="true">
    <rect width="1280" height="400" fill="#fff" />
    <rect width="1280" height="400" y="400" fill="#dc143c" />
  </svg>
);

export const SpainFlagIcon: React.FC<IconProps> = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 500" aria-hidden="true">
    <rect width="750" height="500" fill="#c60b1e" />
    <rect width="750" height="250" y="125" fill="#ffc400" />
  </svg>
);
