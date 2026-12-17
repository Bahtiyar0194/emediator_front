import { ref, shallowRef } from "vue";
import { NCALayerClient } from "ncalayer-js-client";
import { connectNCALayer } from "../utils/ncaLayer";

// Название документа в приложении eGov — сразу на трёх языках (см. utils/egovSign.js)
const DOCUMENT_TITLE = {
  nameEn: "Accession agreement with E-Mediator",
  nameRu: "Договор присоединения к E-Mediator",
  nameKz: "E-Mediator платформасына қосылу шарты",
};

/**
 * Подпись договора присоединения: NCALayer или приложение eGov (QR).
 *
 * getContract() — { uuid, bytes }: подписываем ровно тот файл, который показан;
 * onSigned()    — подпись сохранена;
 * onStale(text) — договор изменился или уже не нужен: его нужно загрузить заново.
 */
export const useJoiningContractSign = ({ getContract, onSigned, onStale }) => {
  const { $axiosPlugin } = useNuxtApp();
  const { t, localeProperties } = useI18n();

  const signError = ref(null);
  const signQR = ref(null);
  const pending = ref(false);
  const ncaLayer = shallowRef(null);

  // Номер попытки: ответ на QR, от которого человек уже ушёл, ошибку не показывает
  let attempt = 0;

  const reset = () => {
    attempt++;
    signError.value = null;
    signQR.value = null;
    pending.value = false;
  };

  const fail = (err) => {
    const { status, data } = err?.response || {};
    pending.value = false;

    if (status === 422 || status === 404) {
      onStale(data?.message);
      return;
    }

    signError.value = {
      message: data?.sigex_error ? t("pages.profile.contract.wrong_key") : t("an_error_occurred"),
      description: data?.message || err?.toString(),
      code: data?.code,
    };
  };

  const signWithNCALayer = async () => {
    reset();
    pending.value = true;

    try {
      await connectNCALayer(ncaLayer);
    } catch (err) {
      pending.value = false;
      signError.value = { message: t("errors.failed_to_connect_ncalayer"), description: err.toString() };
      return;
    }

    const { uuid, bytes } = getContract();

    try {
      const signature = await ncaLayer.value.basicsSignCMS(
        NCALayerClient.basicsStorageAll,
        bytes.slice(0),
        NCALayerClient.basicsCMSParamsDetached,
        NCALayerClient.basicsSignerSignAny,
      );

      await $axiosPlugin.post(`/joining_contract/${uuid}/sign`, {
        signature: Array.isArray(signature) ? signature[0] : signature,
        lang: localeProperties.value.code,
      });
    } catch (err) {
      // Отмена в окне NCALayer — не ошибка: остаёмся на выборе способа
      if (err?.canceledByUser) pending.value = false;
      else fail(err);
      return;
    }

    pending.value = false;
    onSigned();
  };

  const getQR = async () => {
    reset();
    const current = attempt;
    const { uuid } = getContract();
    pending.value = true;

    try {
      const { data: qr } = await $axiosPlugin.post("/auth/get_qr", { data: uuid, mode: "sign" });
      if (current !== attempt) return;
      signQR.value = qr;
      pending.value = false;

      // Оба запроса ждут человека: сначала сканирования, потом подписи. PDF сервер берёт сам
      const { data: sent } = await $axiosPlugin.post("/auth/send_qr", {
        url: qr.dataURL,
        return_key: qr.return_key,
        title: DOCUMENT_TITLE,
      });
      const { data: result } = await $axiosPlugin.post("/auth/sign_qr", {
        url: sent.url,
        data: uuid,
        lang: localeProperties.value.code,
        mode: "sign",
        return_key: qr.return_key,
      });

      // Подпись сохранена, даже если окно с QR уже закрыли
      if (result.signed) onSigned();
    } catch (err) {
      if (current === attempt) fail(err);
    }
  };

  return { signError, signQR, pending, signWithNCALayer, getQR, reset };
};
