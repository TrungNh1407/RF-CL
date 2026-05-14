import { Tests } from './likelihoodRatios';

export interface Recommendation {
  test: string;
  reason: string;
  performance: string;
  recommendation_quote: string;
  class_?: string;
  level?: string;
}

export const getRecommendations = (
  adjustedPtp: number,
  completedTests: Record<string, boolean> = {},
  testResults: Record<Tests, string | undefined> = {} as any
): Recommendation[] => {
  const recommendations: Recommendation[] = [];

  const hasCcta = completedTests['ccta_done'] === true;
  const hasFunctional = ['stress_ecg', 'stress_echo', 'spect', 'pet', 'stress_cmr'].some(
    (test) => completedTests[`${test}_done`] === true
  );

  // Check CCTA for high-risk features
  if (hasCcta && testResults['ccta'] === 'Positive') {
    recommendations.push({
      test: 'Chụp động mạch vành qua da (ICA)',
      reason: 'Nguy cơ biến cố cao trên CCTA - hẹp thân chung động mạch vành trái ≥50%, hoặc hẹp đoạn gần LAD ≥70% kết hợp với bệnh 1 hoặc 2 nhánh mạch vành, hoặc hẹp đoạn gần 3 nhánh mạch vành ≥70%',
      performance: 'ICA kèm theo đánh giá áp lực mạch vành',
      recommendation_quote: '*"Ở những bệnh nhân có nguy cơ cao xảy ra các biến cố bất lợi (bất kể triệu chứng), ICA—kết hợp đánh giá áp lực mạch vành xâm lấn (FFR/iFR) nếu phù hợp—được khuyến cáo, nhằm cải thiện phân tầng nguy cơ, triệu chứng và kết cục tim mạch thông qua tái tưới máu."*\n\n> Chụp động mạch vành xâm lấn/đánh giá áp lực mạch vành được chỉ định nếu đánh giá không xâm lấn cho thấy nguy cơ biến cố cao — ví dụ: CCTA thấy hẹp ≥50% thân chung động mạch vành trái, hoặc hẹp đoạn gần LAD ≥70% với tổn thương 1-2 nhánh, hoặc hẹp đoạn gần 3 nhánh mạch vành ≥70% — hoặc khi bất kỳ thử nghiệm gắng sức nào cho thấy thiếu máu cục bộ cơ tim mức độ trung bình-nặng từ trước đó hoặc triệu chứng rất gợi ý đến bệnh mạch vành tắc nghẽn.',
      class_: 'I',
      level: 'A',
    });
    return recommendations;
  }

  // Check functional tests for high-risk features
  if (hasFunctional) {
    for (const test of ['stress_ecg', 'stress_echo', 'spect', 'pet', 'stress_cmr']) {
      if (completedTests[`${test}_done`] && testResults[test as Tests] === 'Positive') {
        recommendations.push({
          test: 'Chụp động mạch vành qua da (ICA)',
          reason: 'Nguy cơ biến cố cao trên thăm dò chức năng - thiếu máu cục bộ cơ tim gây ra từ mức độ trung bình đến nặng',
          performance: 'ICA kèm theo đánh giá áp lực mạch vành',
          recommendation_quote: '*"Ở những bệnh nhân có nguy cơ cao xảy ra các biến cố bất lợi (bất kể triệu chứng), ICA—kết hợp đánh giá áp lực mạch vành xâm lấn (FFR/iFR) nếu phù hợp—được khuyến cáo, nhằm cải thiện phân tầng nguy cơ, triệu chứng và kết cục tim mạch thông qua tái tưới máu."*\n\n> Chụp động mạch vành xâm lấn/đánh giá áp lực mạch vành được chỉ định nếu đánh giá không xâm lấn cho thấy nguy cơ biến cố cao — ví dụ: CCTA thấy hẹp ≥50% thân chung động mạch vành trái, hoặc hẹp đoạn gần LAD ≥70% với tổn thương 1-2 nhánh, hoặc hẹp đoạn gần 3 nhánh mạch vành ≥70% — hoặc khi bất kỳ thử nghiệm gắng sức nào cho thấy thiếu máu cục bộ cơ tim mức độ trung bình-nặng từ trước đó hoặc triệu chứng rất gợi ý đến bệnh mạch vành tắc nghẽn.',
          class_: 'I',
          level: 'A',
        });
        return recommendations;
      }
    }
  }

  // Very high pre-test probability
  if (adjustedPtp > 85) {
    recommendations.push({
      test: 'Chụp động mạch vành qua da (ICA)',
      reason: 'Xác suất tiền test rất cao',
      performance: 'Chuyển thẳng để chụp mạch vành xâm lấn có đo FFR',
      recommendation_quote: '*"Ở những cá nhân có nguy cơ xuất hiện các biến cố bất lợi cao (bất kể có hay không có triệu chứng), ICA - kết hợp với đánh giá chức năng xâm lấn bằng FFR/iFR khi phù hợp - được khuyến cáo."*',
      class_: 'I',
      level: 'A',
    });
  }
  // Both CCTA and functional testing completed
  else if (hasCcta && hasFunctional) {
    const functionalTests = ['stress_ecg', 'stress_echo', 'spect', 'pet', 'stress_cmr'];
    const anyFunctionalPositive = functionalTests.some((test) => testResults[test as Tests] === 'Positive');

    if (testResults['ccta'] === 'Positive' || anyFunctionalPositive) {
      recommendations.push({
        test: 'Chụp động mạch vành qua da (ICA)',
        reason: 'Chẩn đoán không chắc chắn sau các đánh giá không xâm lấn',
        performance: 'ICA có kèm đánh giá FFR',
        recommendation_quote: '*"Chụp động mạch vành xâm lấn với khả năng đánh giá chức năng xâm lấn được khuyến nghị để xác nhận hoặc loại trừ chẩn đoán bệnh mạch vành tắc nghẽn hoặc ANOCA/INOCA ở những người có chẩn đoán chưa chắc chắn trên các xét nghiệm không xâm lấn."*',
        class_: 'I',
        level: 'B',
      });
    } else {
      recommendations.push({
        test: 'Xem xét tìm kiếm ANOCA/INOCA',
        reason: 'Loại trừ bệnh mạch vành tắc nghẽn nhưng vẫn còn triệu chứng',
        performance: 'Xem xét thử nghiệm đánh giá chức năng mạch vành xâm lấn để kiểm tra các rối loạn vi tuần hoàn hoặc co thắt mạch vành nếu phù hợp',
        recommendation_quote: '*"Ở những bệnh nhân có triệu chứng dằng dai mặc dù đã điều trị nội khoa, nghi ngờ có ANOCA/INOCA (cơn đau thắt ngực với động mạch vành bình thường hoặc tổn thương hẹp vô nghĩa qua hình ảnh không xâm lấn) và chất lượng cuộc sống bị suy giảm. Test chức năng mạch vành xâm lấn được khuyến cáo để xác định các type có tiềm năng điều trị hiệu quả, cả thiện triệu chứng và nâng cao chất lượng sống, có xem xét cùng các mong muốn của người bệnh."*',
        class_: 'I',
        level: 'B',
      });
    }
  }
  // CCTA done but uncertain functional significance
  else if (hasCcta && !hasFunctional && testResults['ccta'] !== 'Positive') {
    recommendations.push({
      test: 'Kiểm tra chức năng hình ảnh không xâm lấn (Non-invasive Functional Imaging)',
      reason: 'Bệnh mạch vành có mức độ ảnh hưởng đến chức năng dòng máu không rõ ràng trên CCTA',
      performance: 'Khuyến cáo khảo sát đánh giá chức năng',
      recommendation_quote: '*"Phương pháp thăm dò chẩn đoán hình ảnh đánh giá chức năng (thiếu máu cơ tim) được khuyến cáo nếu CCTA đã cung cấp thông tin về việc bị CAD nhưng độ ảnh hưởng tới chức năng (dòng chảy hẹp vô nghĩa) không chắc hoặc kết quả CCTA không thể kết luận/chẩn đoán được."*',
      class_: 'I',
      level: 'B',
    });
  }
  // Functional test done and no CCTA
  else if (hasFunctional && !hasCcta) {
    const functionalTests = ['stress_ecg', 'stress_echo', 'spect', 'pet', 'stress_cmr'];
    const anyNonDiagnostic = functionalTests.some(
      (test) => completedTests[`${test}_done`] && testResults[test as Tests] === 'Non-diagnostic'
    );

    if (anyNonDiagnostic) {
      recommendations.push({
        test: 'CCTA',
        reason: 'Xét nghiệm chức năng không mang lại giá trị chẩn đoán',
        performance: 'CCTA được khuyên dùng khi test chức năng không đem lại chẩn đoán rõ',
        recommendation_quote: '*"CCTA được khuyến nghị ở những bệnh nhân có khả năng bị bệnh từ mức thấp tới trung bình (PTP >5%–50%) nếu các thử nghiệm ảnh học đánh giá chức năng thiếu máu cục bộ không mang lại giá trị chẩn đoán."*',
        class_: 'I',
        level: 'B',
      });
    } else {
      if (adjustedPtp > 5 && adjustedPtp <= 50) {
        recommendations.push({
          test: 'CCTA',
          reason: 'Loại trừ bệnh mạch vành tắc nghẽn ở dải PTP phù hợp',
          performance: 'CCTA được khuyên dùng để kiểm định lại việc không bị bệnh thắt hẹp mạch vành ý nghĩa',
          recommendation_quote: '*"Để loại trừ bệnh CAD tắc nghẽn trong những bệnh nhân với khả năng chẩn đoán bệnh từ trước (PTP) ở mức thấp đến vừa (>5%–50%), CCTA là phương chẩn đoán hình ảnh khuyên được ưu tiên."*',
          class_: 'I',
          level: 'B',
        });
      } else if (adjustedPtp <= 5) {
        recommendations.push({
          test: 'Xem xét ANOCA/INOCA',
          reason: 'Các test đánh giá chức năng đều Âm tính kết hợp với một mức PTP rất thấp gợi ý vào nguyên nhân bệnh do nhóm hẹp không tắc nghẽn gây ra',
          performance: 'Khuyên dùng thủ thuật chụp xâm lấn xác định chức năng để đánh giá loại viêm/tắc vi mạch tuần hoàn hay do vấn đề gây co thắt',
          recommendation_quote: '*"Trong các trương hợp các bệnh nhân vẫn có triệu chứng dai dẳng măc dù liên tục điều trị theo chuẩn và nghi có bị bệnh là do loại ANOCA/INOCA (VD cơn đau thắt ngực đi với động mạch vành bình thường hoặc thấy chỉ chỗ tắc hẹp dưới bình thường nhẹ trên các phương pháp hình ảnh khảo sát chưa xâm lấn). Đi cùng theo mức độ cuộc sống chịu áp lực sống khó hơn. Đề xuất khảo sát bằng thiết bị đánh giá có chức năng và hình chẩn sâu hơn tìm về kiểu hình lâm sàng gốc nhằm giúp bệnh nhân chữa điều trị hiệu quả để tăng chất sinh hoạt theo quyết định phù hợp nhất."*',
          class_: 'I',
          level: 'B',
        });
      }
    }
  }
  // No prior testing - recommendations based on PTP
  else if (!hasCcta && !hasFunctional) {
    if (adjustedPtp <= 5) {
      recommendations.push({
        test: 'Xem xét hoãn làm thêm xét nghiệm',
        reason: 'Xác suất tiền chẩn đoán trước (pre-test) xuất hiện ở tỉ lệ rất thấp',
        performance: 'Kéo theo rủi ro kết quả dương tính giả quá mức lợi ích mong được',
        recommendation_quote: '*"Với các bệnh nhân chỉ có mức xuất hiện dấu hiệu bệnh mạch vành ở dạng tỷ lệ mức nghẽn CAD cực nhỏ/rất hiếm (<=5%), đề thi nên xem lại cân nhắc lùi không nên áp dụng xét nghiệm có phần dư thừa."*',
        class_: 'IIa',
        level: 'B',
      });
    } else if (adjustedPtp > 5 && adjustedPtp <= 50) {
      recommendations.push({
        test: 'CCTA hoặc Hình ảnh học chức năng',
        reason: 'Xác suất PTP thuộc mức Thấp, Trung bình',
        performance: 'Áp dụng chọn trong một phương thức đều hợp lý',
        recommendation_quote: '*"Với nhóm bệnh nhân có các dấu hiệu triệu chứng của cơn đau CCS với rủi ro chẩn đoán khả năng xuất hiện PTP tắc CAD cao hơn > 5%, CCTA hoặc Khảo sát kiểm tra hình học không xâm lấn chẩn có các hình máu khối cục cơ xuất hiện có hiện diện. Khuyên nên cài làm những đánh giá kiểm định này làm bài test chạy bước chẩn đầu."*',
        class_: 'I',
        level: 'B',
      });
    } else if (adjustedPtp > 50 && adjustedPtp <= 85) {
      recommendations.push({
        test: 'Hình ảnh học chức năng',
        reason: 'Khả năng có PTP rơi ngưỡng cực cao ban đầu',
        performance: 'Chẩn hình chức năng cần làm ưu tiên trước',
        recommendation_quote: '*"Một cá nhân đang trong dạng cần nghi bị CAD mức từ 15-85% trung cho tới Cao. Yêu cầu khuyến học là nên bắt làm Bài Test khả sát chức năng sức để theo các cục máu vón để nhận ước kết các biến có trong khả rủi từ MACE."*',
        class_: 'I',
        level: 'B',
      });
    }
  }

  return recommendations;
};
