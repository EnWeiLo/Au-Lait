/** YouTube Music answers in English here, which its parser needs; the shelves everyone has are given their names back. */
const NAMES: Record<string, string> = {
  'Listen again': '再聽一次', 'Quick picks': '快速精選', 'Mixed for you': '為你混搭', 'Your daily discover': '每日探索', 'New releases': '最新發行', 'New albums & singles': '最新專輯和單曲',
  'Trending': '發燒歌曲', 'Trending songs for you': '為你推薦的熱門歌', 'Charts': '排行榜', 'Moods & genres': '心情與曲風', 'Moods and genres': '心情與曲風', 'Moods & moments': '心情與時刻', 'Genres': '曲風', 'New music videos': '最新 MV',
  'Recommended music videos': '推薦的 MV', 'Forgotten favorites': '好久沒聽的愛歌', 'Covers and remixes': '翻唱和混音', 'Live performances': '現場演出', 'Long listening': '長時間聆聽', 'From your library': '你的媒體庫',
  'Albums for you': '為你推薦的專輯', 'Recommended albums': '推薦專輯', 'Recommended playlists': '推薦播放清單', 'Featured playlists for you': '精選播放清單', 'From the community': '社群播放清單', 'Your shows': '你的節目',
  'Top songs': '熱門歌曲', 'Albums': '專輯', 'Singles': '單曲', 'Singles & EPs': '單曲和 EP', 'Videos': '影片', 'Featured on': '收錄在', 'Fans might also like': '粉絲也喜歡', 'Playlists': '播放清單', 'Latest episodes': '最新單集', 'Top music videos': '熱門 MV', 'Top artists': '熱門歌手',
  'Chill': '放鬆', 'Christmas': '聖誕', 'Commute': '通勤', 'Energize': '提神', 'Energise': '提神', 'Feel good': '好心情', 'Focus': '專注', 'Gaming': '電玩', 'Party': '派對', 'Romance': '浪漫', 'Sad': '傷心', 'Sleep': '睡眠', 'Workout': '運動', 'Summer': '夏天', 'Halloween': '萬聖節', 'Pride': '彩虹',
  'African': '非洲音樂', 'Arabic': '阿拉伯音樂', 'Blues': '藍調', 'Bollywood & Indian': '寶萊塢與印度', 'Brazilian': '巴西音樂', 'Christian & gospel': '基督教與福音', 'Classical': '古典', 'Country & Americana': '鄉村與美式', 'Dance & electronic': '舞曲與電子', 'Decades': '年代金曲', 'Family': '親子', 'Folk & acoustic': '民謠與原聲', 'Hip-hop': '嘻哈', 'Indie & alternative': '獨立與另類', 'Jazz': '爵士', 'Latin': '拉丁', 'Mandopop & cantopop': '華語與粵語流行', 'Metal': '金屬', 'OPM': '菲律賓流行', 'Pop': '流行', 'R&B & soul': 'R&B 與靈魂樂', 'Reggae & caribbean': '雷鬼與加勒比', 'Rock': '搖滾', 'Songwriters & producers': '詞曲作者與製作人', 'Soundtracks & musicals': '原聲帶與音樂劇', 'Song mixes': '歌曲合輯', 'New & trending songs': '最新熱門歌曲', 'Artists': '歌手', 'Songs': '歌曲',
  'Today': '今天', 'Yesterday': '昨天', 'This week': '這週', 'Last week': '上週', 'Older': '更早',
};
export function shelfName(title: string): string {
  const similar = title.match(/^Similar to (.+)$/i);
  return similar ? `和「${similar[1]}」相似` : (NAMES[title] ?? title);
}

const WORDS: [RegExp, string][] = [
  [/\bAlbum\b/g, '專輯'], [/\bSingle\b/g, '單曲'], [/\bPlaylist\b/g, '播放清單'], [/\bArtist\b/g, '歌手'], [/\bSong\b/g, '歌曲'], [/\bVideo\b/g, '影片'],
  [/([\d,.]+[KMB]?) (?:songs?|tracks?)\b/g, '$1 首'], [/(\d+)\+? hours?\b,? ?/g, '$1 小時 '], [/(\d+) minutes?\b/g, '$1 分鐘'], [/([\d,.]+[KMB]?) (?:views?)\b/g, '觀看 $1 次'], [/([\d,.]+[KMB]?) (?:plays?)\b/g, '播放 $1 次'],
  [/([\d,.]+[KMB]?) monthly audience\b/g, '每月 $1 位聽眾'], [/([\d,.]+[KMB]?) subscribers?\b/g, '$1 位訂閱者'],
];
/** The small print under a name ("Album • 2024 · 12 songs"). Only whole words of YouTube's own; a record called "Single" is a name, not this. */
export const smallPrint = (text: string) => WORDS.reduce((t, [from, to]) => t.replace(from, to), text).trim();
