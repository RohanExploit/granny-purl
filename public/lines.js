// What Granny says when the model is asleep, and to visitors of the demo.
export const LINES = {
  fresh: ['A new promise! I had just the wool for it. It was in the bin.', 'Lovely. I believe you completely, and I have started knitting anyway.', 'Cast on, dear. It is small now. They all start small.'],
  1: ['It has settled in nicely. That is not a compliment.', 'I gave it a border. It seems to be staying.'],
  2: ['Pom-poms, dear. You left me no choice.', 'I had pom-poms left over, and you had a promise left over.'],
  3: ['Two weeks. You know what that means. Tinsel.', 'The tinsel sheds. So will your excuses.'],
  4: ['I have run electricity to it, dear. People can see it from the road.', 'It blinks now. The neighbours have asked.'],
  done: ['Finished! I have unravelled it, and I am only crying because of the wool dust.', 'Well, look at you. One gold star, sewn on crooked, with love.', 'Gone! I shall miss it. No, I shall not.'],
  empty: ['Nothing unfinished? Then this is just a sweater, dear. A very bad one.'],
  still_open: ['GitHub says it is still open, dear. Granny checks.'],
  dropped: ['You let that one go. Sensible. Not every sock needs a pair.'],
};
export const pick = (key, n = 0) => { const list = LINES[key] || LINES.fresh; return list[Math.abs(Math.trunc(n)) % list.length]; };
