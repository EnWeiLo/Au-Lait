/** YouTube Music answers in English here, which its parser needs; the shelves everyone has are given their names back. */
const NAMES: Record<string, string> = {
  'Listen again': '再聽一次', 'Quick picks': '快速精選', 'Mixed for you': '為你混搭', 'Your daily discover': '每日探索', 'New releases': '最新發行', 'New albums & singles': '最新專輯和單曲',
  'Trending': '發燒歌曲', 'Trending songs for you': '為你推薦的熱門歌', 'Charts': '排行榜', 'Moods & genres': '心情與曲風', 'Moods and genres': '心情與曲風', 'Moods & moments': '心情與時刻', 'Genres': '曲風', 'New music videos': '最新 MV',
  'Recommended music videos': '推薦的 MV', 'Forgotten favorites': '好久沒聽的愛歌', 'Covers and remixes': '翻唱和混音', 'Live performances': '現場演出', 'Long listening': '長時間聆聽', 'From your library': '你的媒體庫',
  'Albums for you': '為你推薦的專輯', 'Recommended albums': '推薦專輯', 'Recommended playlists': '推薦播放清單', 'Featured playlists for you': '精選播放清單', 'From the community': '社群播放清單', 'Your shows': '你的節目',
  'Top songs': '熱門歌曲', 'Albums': '專輯', 'Singles': '單曲', 'Singles & EPs': '單曲和 EP', 'Videos': '影片', 'Featured on': '收錄在', 'Fans might also like': '粉絲也喜歡', 'Playlists': '播放清單', 'Latest episodes': '最新單集', 'Top music videos': '熱門 MV', 'Top artists': '熱門歌手',
  'Today': '今天', 'Yesterday': '昨天', 'This week': '這週', 'Last week': '上週', 'Older': '更早',
};
export function shelfName(title: string): string {
  const similar = title.match(/^Similar to (.+)$/i);
  return similar ? `和「${similar[1]}」相似` : (NAMES[title] ?? title);
}
