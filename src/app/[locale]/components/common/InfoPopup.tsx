import React from 'react'

interface DialogButtonProps {
  title: string
  iconColor?: string
  handleClickOpen: () => void
}

interface DialogTitleProps {
  onClose: () => void
  children: React.ReactNode
}

interface InfoPopupProps {
  title: string
  iconColor?: string
  children: React.ReactNode
}

const DialogButton = (props: DialogButtonProps) => {
  const { title, handleClickOpen, iconColor = 'text-gray-300' } = props
  return (
    <button
      type="button"
      aria-label={`${title} info`}
      className="group -my-2.5 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center align-middle"
      onClick={handleClickOpen}
    >
      <span
        className={`${iconColor} flex h-6 w-6 items-center justify-center rounded-full bg-gray-700 text-xs font-semibold transition-colors group-hover:bg-gray-600`}
      >
        i
      </span>
    </button>
  )
}

const DialogTitle = (props: DialogTitleProps) => {
  const { children, onClose, ...other } = props
  return (
    <div
      className="relative m-0 border-b border-gray-700 p-4 pr-12 text-gray-200"
      {...other}
    >
      <h3 className="text-lg font-semibold text-gray-200">{children}</h3>
      {onClose ? (
        <button
          type="button"
          aria-label="close"
          className="absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center text-gray-400 transition-colors hover:text-gray-200"
          onClick={onClose}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      ) : null}
    </div>
  )
}

const InfoPopup: React.FunctionComponent<InfoPopupProps> = (props) => {
  const { title, children } = props
  const [open, setOpen] = React.useState(false)

  const handleClickOpen = () => {
    setOpen(true)
  }
  const handleClose = () => {
    setOpen(false)
  }

  return (
    <>
      <DialogButton handleClickOpen={handleClickOpen} {...props} />
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={handleClose}
        >
          <div
            className="bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-gray-700 text-left hyphens-manual"
            onClick={(e) => e.stopPropagation()}
          >
            <DialogTitle onClose={handleClose}>{title}</DialogTitle>
            <div className="p-6 text-gray-300">{children}</div>
          </div>
        </div>
      )}
    </>
  )
}

export default InfoPopup
