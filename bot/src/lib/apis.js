import axios from "axios";

/**
 * Fetches current weather for a city.
 * @param {string} city
 * @returns {Promise<{temp: number, feels_like: number, description: string, humidity: number, city: string, country: string}>}
 */
export async function getWeather(city) {
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) throw new Error("OPENWEATHER_API_KEY not set");

  const url = `https://api.openweathermap.org/data/2.5/weather`;
  const { data } = await axios.get(url, {
    params: { q: city, appid: key, units: "metric" },
  });

  return {
    temp: Math.round(data.main.temp),
    feels_like: Math.round(data.main.feels_like),
    description: data.weather[0].description,
    humidity: data.main.humidity,
    city: data.name,
    country: data.sys.country,
    wind: Math.round(data.wind.speed),
    icon: data.weather[0].icon,
  };
}

/**
 * Formats weather data into a Slack Block Kit message.
 * @param {ReturnType<typeof getWeather> extends Promise<infer T> ? T : never} weather
 * @returns {Object[]} Slack blocks
 */
export function formatWeatherBlocks(weather) {
  const iconUrl = `https://openweathermap.org/img/wn/${weather.icon}@2x.png`;
  return [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*🌤 Weather in ${weather.city}, ${weather.country}*\n${weather.description}`,
      },
      accessory: {
        type: "image",
        image_url: iconUrl,
        alt_text: weather.description,
      },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*🌡 Temp*\n${weather.temp}°C (feels like ${weather.feels_like}°C)` },
        { type: "mrkdwn", text: `*💧 Humidity*\n${weather.humidity}%` },
        { type: "mrkdwn", text: `*💨 Wind*\n${weather.wind} m/s` },
      ],
    },
  ];
}

/**
 * Fetches a random meme from r/ProgrammerHumor.
 * @returns {Promise<{title: string, url: string, postUrl: string}>}
 */
export async function getMeme() {
  const subreddits = ["ProgrammerHumor", "memes", "dankmemes"];
  const sub = subreddits[Math.floor(Math.random() * subreddits.length)];

  const { data } = await axios.get(
    `https://www.reddit.com/r/${sub}/hot.json?limit=50`,
    { headers: { "User-Agent": "Bob-Slack-Bot/1.0" } }
  );

  const posts = data.data.children.filter(
    (p) =>
      !p.data.is_self &&
      !p.data.over_18 &&
      (p.data.url.endsWith(".jpg") ||
        p.data.url.endsWith(".png") ||
        p.data.url.endsWith(".gif"))
  );

  if (!posts.length) throw new Error("No memes found");

  const post = posts[Math.floor(Math.random() * posts.length)].data;
  return {
    title: post.title,
    url: post.url,
    postUrl: `https://reddit.com${post.permalink}`,
  };
}

/**
 * Fetches a random programming joke from JokeAPI.
 * @returns {Promise<string>} Formatted joke text
 */
export async function getJoke() {
  const { data } = await axios.get(
    "https://v2.jokeapi.dev/joke/Programming,Miscellaneous?blacklistFlags=nsfw,racist,sexist"
  );

  if (data.type === "twopart") {
    return `${data.setup}\n\n_${data.delivery}_`;
  }

  return data.joke;
}

/**
 * Fetches GitHub repo info.
 * @param {string} repo - e.g. "owner/repo"
 * @returns {Promise<Object>}
 */
export async function getGithubRepo(repo) {
  const headers = process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {};

  const { data } = await axios.get(`https://api.github.com/repos/${repo}`, { headers });
  return data;
}

/**
 * Fetches recent commits for a repo.
 * @param {string} repo - e.g. "owner/repo"
 * @param {number} count - number of commits
 * @returns {Promise<Array>}
 */
export async function getRecentCommits(repo, count = 5) {
  const headers = process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {};

  const { data } = await axios.get(
    `https://api.github.com/repos/${repo}/commits?per_page=${count}`,
    { headers }
  );

  return data.map((c) => ({
    sha: c.sha.slice(0, 7),
    message: c.commit.message.split("\n")[0],
    author: c.commit.author.name,
    url: c.html_url,
    date: c.commit.author.date,
  }));
}

/**
 * Formats repo info as Slack blocks.
 * @param {Object} repo - GitHub API repo object
 * @returns {Object[]} Slack blocks
 */
export function formatRepoBlocks(repo) {
  return [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*<${repo.html_url}|${repo.full_name}>*\n${repo.description ?? "_No description_"}`,
      },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*⭐ Stars*\n${repo.stargazers_count}` },
        { type: "mrkdwn", text: `*🍴 Forks*\n${repo.forks_count}` },
        { type: "mrkdwn", text: `*🐛 Open Issues*\n${repo.open_issues_count}` },
        { type: "mrkdwn", text: `*📝 Language*\n${repo.language ?? "Unknown"}` },
      ],
    },
  ];
}
