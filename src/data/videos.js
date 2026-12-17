// Built-in finger-trick videos, keyed by case id. Empty by default.
//
// Add a YouTube link for any case and it is embedded for every solve that uses that case.
// A start time in the link (t=95, t=1m35s or start=95) is kept, so one long tutorial can
// serve many cases.
//
// Case ids: 'cross', 'f2l-1' … 'f2l-41', 'oll-1' … 'oll-57',
//           'pll-aa', 'pll-ab', 'pll-e', 'pll-f', 'pll-ga' … 'pll-gd', 'pll-h', 'pll-ja', 'pll-jb',
//           'pll-na', 'pll-nb', 'pll-ra', 'pll-rb', 'pll-t', 'pll-ua', 'pll-ub', 'pll-v', 'pll-y', 'pll-z'
//
// Example:
//   'pll-t': 'https://www.youtube.com/watch?v=VIDEO_ID&t=42',
//
// Links pasted in the app are kept in that browser only (localStorage) and take priority.
export const VIDEOS = {
  'oll-23': 'https://www.youtube.com/watch?v=YvgWA5n7-y0',
};
