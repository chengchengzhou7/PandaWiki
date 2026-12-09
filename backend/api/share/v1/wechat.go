package v1

type WechatAppInfoResp struct {
	WeChatAppIsEnabled bool   `json:"wechat_app_is_enabled"`
	DisclaimerContent  string `json:"disclaimer_content"`
}
