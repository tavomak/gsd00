import { toast } from 'react-toastify';

const toastConfig = {
  position: 'top-center',
  autoClose: 5000,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: 'colored',
};

const useNotify = () => {
  // options: any react-toastify option, e.g. { toastId } to avoid duplicates.
  const notification = (status, message, options = {}) => {
    const notifyMap = {
      success: toast.success,
      warning: toast.warning,
      info: toast.info,
      error: toast.error,
    };

    const notify = notifyMap[status] || toast.success;
    notify(message, { ...toastConfig, ...options });
  };
  return [notification];
};

export default useNotify;
