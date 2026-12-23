// The film: which words each shot covers. Together they must be narration.txt, word for word.
export const FILM = {
  name: 'reel', // the MP4's file name
  shots: [
    ['s01', 'If you wave at your neighbor, he waves back.'],
    ['s02', 'You see, a wave costs nothing.'],
  ],
  // Optional:
  // duration: 8.4,                              seconds; default is just after the last word
  // captions: ['If you wave', 'at your ...'],   your own caption groups; default is automatic
  // written: { 'sixty feet': '60 feet' },   caption text that differs from what is said
};
