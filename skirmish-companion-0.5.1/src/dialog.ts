// Browser confirm/prompt dialogs are often suppressed in cross-origin frames.
export function ask(message: string, initial?: string): Promise<string | null> {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog")
    dialog.className = "review"
    const form = document.createElement("form")
    form.method = "dialog"
    const label = document.createElement("label")
    label.textContent = message
    form.append(label)
    const input = document.createElement("input")
    if (initial !== undefined) {
      input.value = initial
      label.append(input)
    }
    for (const name of ["Cancel", "Confirm"]) {
      const button = document.createElement("button")
      button.value = button.textContent = name
      if (name === "Confirm") button.className = "primary"
      form.append(button)
    }
    dialog.append(form)
    dialog.onclose = () => {
      dialog.remove()
      resolve(dialog.returnValue === "Confirm" ? (initial === undefined ? "ok" : input.value) : null)
    }
    document.body.append(dialog)
    dialog.showModal()
  })
}
