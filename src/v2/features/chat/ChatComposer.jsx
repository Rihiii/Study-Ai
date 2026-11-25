export default function ChatComposer({
  selectedImage,
  setSelectedImage,
  imageInputRef,
  prepareChatAttachment,
  handleSend,
  input,
  setInput,
  isSending,
  isLoadingMessages,
  isLoadingMemory,
}) {
  return (
    <>
{selectedImage && (
        <div className="chat-image-preview">
          {selectedImage.kind === 'image'
            ? <img src={selectedImage.dataUrl} alt="送信する写真のプレビュー" />
            : <span className="chat-file-preview-icon">{selectedImage.kind === 'pdf' ? '📄 PDF' : '📝 TXT'}</span>}
          <span>{selectedImage.name}</span>
          <button type="button" aria-label="添付ファイルを削除" onClick={() => {
            setSelectedImage(null)
            if (imageInputRef.current) imageInputRef.current.value = ''
          }}>×</button>
        </div>
      )}
      <form
        className="chat-input-area"
        onSubmit={handleSend}
      >
        <input ref={imageInputRef} className="chat-image-file-input" type="file" accept="image/*,.pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            try { setSelectedImage(await prepareChatAttachment(file)) }
            catch (error) { alert(error.message || 'ファイルを読み込めませんでした。'); event.target.value = '' }
          }}
          disabled={isSending || isLoadingMessages || isLoadingMemory}
        />
        <button type="button" className="chat-attach-button" aria-label="写真・ファイルを添付" title="写真・ファイルを添付"
          onClick={() => imageInputRef.current?.click()}
          disabled={isSending || isLoadingMessages || isLoadingMemory}
        >＋</button>
        <input
          type="text"
          value={input}
          onChange={(e) =>
            setInput(e.target.value)
          }
          placeholder={
            isLoadingMemory
              ? '長期記憶を読み込んでいるよ...'
              : 'メッセージを入力...'
          }
          disabled={
            isSending ||
            isLoadingMessages ||
            isLoadingMemory
          }
        />

        <button
          type="submit"
          disabled={
            (!input.trim() && !selectedImage) ||
            isSending ||
            isLoadingMessages ||
            isLoadingMemory
          }
        >
          {isSending ? '…' : '➤'}
        </button>
      </form>
    </>
  )
}
