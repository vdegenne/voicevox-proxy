export interface VoicevoxStyle {
	name: string
	id: number
}

export interface VoicevoxSpeaker {
	name: string
	styles: VoicevoxStyle[]
}

export interface VoiceInfo {
	name: string
	id: number
}

export const VOICES = [
	{name: '四国めたん (ノーマル)', id: 2},
	{name: '四国めたん (あまあま)', id: 0},
	{name: '四国めたん (ツンツン)', id: 6},
	{name: '四国めたん (セクシー)', id: 4},
	{name: '四国めたん (ささやき)', id: 36},
	{name: '四国めたん (ヒソヒソ)', id: 37},

	{name: 'ずんだもん (ノーマル)', id: 3},
	{name: 'ずんだもん (あまあま)', id: 1},
	{name: 'ずんだもん (ツンツン)', id: 7},
	{name: 'ずんだもん (セクシー)', id: 5},
	{name: 'ずんだもん (ささやき)', id: 22},
	{name: 'ずんだもん (ヒソヒソ)', id: 38},
	{name: 'ずんだもん (ヘロヘロ)', id: 75},
	{name: 'ずんだもん (なみだめ)', id: 76},

	{name: '春日部つむぎ (ノーマル)', id: 8},
	{name: '雨晴はう (ノーマル)', id: 10},

	{name: '波音リツ (ノーマル)', id: 9},
	{name: '波音リツ (クイーン)', id: 65},

	{name: '玄野武宏 (ノーマル)', id: 11},
	{name: '玄野武宏 (喜び)', id: 39},
	{name: '玄野武宏 (ツンギレ)', id: 40},
	{name: '玄野武宏 (悲しみ)', id: 41},

	{name: '白上虎太郎 (ふつう)', id: 12},
	{name: '白上虎太郎 (わーい)', id: 32},
	{name: '白上虎太郎 (びくびく)', id: 33},
	{name: '白上虎太郎 (おこ)', id: 34},
	{name: '白上虎太郎 (びえーん)', id: 35},

	{name: '青山龍星 (ノーマル)', id: 13},
	{name: '青山龍星 (熱血)', id: 81},
	{name: '青山龍星 (不機嫌)', id: 82},
	{name: '青山龍星 (喜び)', id: 83},
	{name: '青山龍星 (しっとり)', id: 84},
	{name: '青山龍星 (かなしみ)', id: 85},
	{name: '青山龍星 (囁き)', id: 86},

	{name: '冥鳴ひまり (ノーマル)', id: 14},

	{name: '九州そら (ノーマル)', id: 16},
	{name: '九州そら (あまあま)', id: 15},
	{name: '九州そら (ツンツン)', id: 18},
	{name: '九州そら (セクシー)', id: 17},
	{name: '九州そら (ささやき)', id: 19},

	{name: 'もち子さん (ノーマル)', id: 20},
	{name: 'もち子さん (セクシー／あん子)', id: 66},
	{name: 'もち子さん (泣き)', id: 77},
	{name: 'もち子さん (怒り)', id: 78},
	{name: 'もち子さん (喜び)', id: 79},
	{name: 'もち子さん (のんびり)', id: 80},

	{name: '剣崎雌雄 (ノーマル)', id: 21},

	{name: 'WhiteCUL (ノーマル)', id: 23},
	{name: 'WhiteCUL (たのしい)', id: 24},
	{name: 'WhiteCUL (かなしい)', id: 25},
	{name: 'WhiteCUL (びえーん)', id: 26},

	{name: '後鬼 (人間ver.)', id: 27},
	{name: '後鬼 (ぬいぐるみver.)', id: 28},
	{name: '後鬼 (人間（怒り）ver.)', id: 87},
	{name: '後鬼 (鬼ver.)', id: 88},

	{name: 'No.7 (ノーマル)', id: 29},
	{name: 'No.7 (アナウンス)', id: 30},
	{name: 'No.7 (読み聞かせ)', id: 31},

	{name: 'ちび式じい (ノーマル)', id: 42},

	{name: '櫻歌ミコ (ノーマル)', id: 43},
	{name: '櫻歌ミコ (第二形態)', id: 44},
	{name: '櫻歌ミコ (ロリ)', id: 45},

	{name: '小夜/SAYO (ノーマル)', id: 46},

	{name: 'ナースロボ＿タイプＴ (ノーマル)', id: 47},
	{name: 'ナースロボ＿タイプＴ (楽々)', id: 48},
	{name: 'ナースロボ＿タイプＴ (恐怖)', id: 49},
	{name: 'ナースロボ＿タイプＴ (内緒話)', id: 50},

	{name: '†聖騎士 紅桜† (ノーマル)', id: 51},
	{name: '雀松朱司 (ノーマル)', id: 52},
	{name: '麒ヶ島宗麟 (ノーマル)', id: 53},
	{name: '春歌ナナ (ノーマル)', id: 54},

	{name: '猫使アル (ノーマル)', id: 55},
	{name: '猫使アル (おちつき)', id: 56},
	{name: '猫使アル (うきうき)', id: 57},
	{name: '猫使アル (つよつよ)', id: 110},
	{name: '猫使アル (へろへろ)', id: 111},

	{name: '猫使ビィ (ノーマル)', id: 58},
	{name: '猫使ビィ (おちつき)', id: 59},
	{name: '猫使ビィ (人見知り)', id: 60},
	{name: '猫使ビィ (つよつよ)', id: 112},

	{name: '中国うさぎ (ノーマル)', id: 61},
	{name: '中国うさぎ (おどろき)', id: 62},
	{name: '中国うさぎ (こわがり)', id: 63},
	{name: '中国うさぎ (へろへろ)', id: 64},

	{name: '栗田まろん (ノーマル)', id: 67},
	{name: 'あいえるたん (ノーマル)', id: 68},

	{name: '満別花丸 (ノーマル)', id: 69},
	{name: '満別花丸 (元気)', id: 70},
	{name: '満別花丸 (ささやき)', id: 71},
	{name: '満別花丸 (ぶりっ子)', id: 72},
	{name: '満別花丸 (ボーイ)', id: 73},

	{name: '琴詠ニア (ノーマル)', id: 74},

	{name: 'Voidoll (ノーマル)', id: 89},

	{name: 'ぞん子 (ノーマル)', id: 90},
	{name: 'ぞん子 (低血圧)', id: 91},
	{name: 'ぞん子 (覚醒)', id: 92},
	{name: 'ぞん子 (実況風)', id: 93},

	{name: '中部つるぎ (ノーマル)', id: 94},
	{name: '中部つるぎ (怒り)', id: 95},
	{name: '中部つるぎ (ヒソヒソ)', id: 96},
	{name: '中部つるぎ (おどおど)', id: 97},
	{name: '中部つるぎ (絶望と敗北)', id: 98},

	{name: '離途 (ノーマル)', id: 99},
	{name: '離途 (シリアス)', id: 101},

	{name: '黒沢冴白 (ノーマル)', id: 100},

	{name: 'ユーレイちゃん (ノーマル)', id: 102},
	{name: 'ユーレイちゃん (甘々)', id: 103},
	{name: 'ユーレイちゃん (哀しみ)', id: 104},
	{name: 'ユーレイちゃん (ささやき)', id: 105},
	{name: 'ユーレイちゃん (ツクモちゃん)', id: 106},

	{name: '東北ずん子 (ノーマル)', id: 107},
	{name: '東北きりたん (ノーマル)', id: 108},
	{name: '東北イタコ (ノーマル)', id: 109},

	{name: 'あんこもん (ノーマル)', id: 113},
	{name: 'あんこもん (つよつよ)', id: 114},
	{name: 'あんこもん (よわよわ)', id: 115},
	{name: 'あんこもん (けだるげ)', id: 116},
	{name: 'あんこもん (ささやき)', id: 117},

	{name: '夜語トバリ (ノーマル)', id: 118},
	{name: '夜語トバリ (明るい)', id: 119},
	{name: '夜語トバリ (哀しみ)', id: 120},
	{name: '夜語トバリ (呆れ)', id: 121},

	{name: '暁記ミタマ (ノーマル)', id: 122},
	{name: '暁記ミタマ (怒り)', id: 123},
	{name: '暁記ミタマ (哀しみ)', id: 124},
	{name: '暁記ミタマ (ささやき)', id: 125},

	{name: '里石ユカ (つぼみ)', id: 126},
] as const satisfies VoiceInfo[]

export type VoiceName = (typeof VOICES)[number]['name']

export function getVoiceInfo(name: VoiceName) {
	return VOICES.find(function (voice) {
		return voice.name === name
	})!
}

export function getVoiceFromKey(key: string) {
	const hash = [...key].reduce(
		(hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0,
		0,
	)

	return VOICES[hash % VOICES.length]
}
