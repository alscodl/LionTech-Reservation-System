package com.liontech.project.service;

import com.liontech.project.common.PageResponse;
import com.liontech.project.common.exception.BusinessException;
import com.liontech.project.common.exception.ErrorCode;
import com.liontech.project.domain.Resource;
import com.liontech.project.domain.ResourceStatus;
import com.liontech.project.domain.ResourceType;
import com.liontech.project.dto.ResourceRequest;
import com.liontech.project.dto.ResourceResponse;
import com.liontech.project.dto.ResourceSearchCondition;
import com.liontech.project.dto.ResourceStatusRequest;
import com.liontech.project.repository.ResourceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)   // 기본은 읽기 전용, 쓰는 메서드만 따로 표시
public class ResourceService {

    private final ResourceRepository resourceRepository;
    // 자원 상태 변경·비활성화 시 미래 예약 자동 반려에 사용 (requirements 5-6)
    private final ReservationService reservationService;

    // ===== 조회 (직원·관리자) =====

    // 자원 검색 (활성 자원만, 조건·페이징). 빈 키워드("")는 조건 없음으로 처리
    public PageResponse<ResourceResponse> searchResources(ResourceSearchCondition cond, Pageable pageable) {
        String keyword = StringUtils.hasText(cond.getKeyword()) ? cond.getKeyword().trim() : null;
        Page<Resource> page = resourceRepository.search(
                cond.getType(), cond.getStatus(), cond.getMinCapacity(), keyword, pageable);
        return PageResponse.of(page, ResourceResponse::from);
    }

    // 자원 상세 (비활성이면 404)
    // findActiveResource로 살아 있는 자원 찾고 DTO로 바꿔서 돌려줌
    public ResourceResponse getResource(Long id) {
        return ResourceResponse.from(findActiveResource(id));
    }

    // ===== 관리 (관리자) =====

    // 등록 → 201
    @Transactional
    public ResourceResponse create(ResourceRequest req) {
        validateTypeFields(req.type(), req);    // 1. 필수 조건 검사

        Resource resource;                              // 2. 빈 변수 준비
        if (req.type() == ResourceType.MEETING_ROOM) {  // 3. 유형별로 만들기
            resource = Resource.meetingRoom(
                    req.name(), req.description(), req.location(),
                    req.capacity(), req.amenities());
        } else {
            if (resourceRepository.existsBySerialNumber(req.serialNumber())) {  // 4. 관리 번호 중복 검사
                throw new BusinessException(ErrorCode.DUPLICATE_SERIAL_NUMBER);
            }
            resource = Resource.equipment(
                    req.name(), req.description(), req.location(),
                    req.category(), req.modelName(), req.serialNumber());
        }

        return ResourceResponse.from(resourceRepository.save(resource));    // 5. 저장 후 응답
    }

    // 수정 (유형은 기존 그대로, 요청의 type은 무시)
    @Transactional
    public ResourceResponse update(Long id, ResourceRequest req) {
        Resource resource = findActiveResource(id);     // 1. 기존 자원 찾기
        validateTypeFields(resource.getType(), req);    // 2. 기존 유형으로 검사 (유형을 바꿀 수 없다고 정함)

        if (resource.getType() == ResourceType.MEETING_ROOM) {
            resource.updateMeetingRoom(                 // 3. 값 바꾸기
                    req.name(), req.description(), req.location(),
                    req.capacity(), req.amenities());
        } else {
            if (resourceRepository.existsBySerialNumberAndIdNot(req.serialNumber(), id)) {  // 4. 관리 번호 중복 검사
                                                                                // 중복 검사에서 자기 자신 제외:
                throw new BusinessException(ErrorCode.DUPLICATE_SERIAL_NUMBER);
            }
            resource.updateEquipment(
                    req.name(), req.description(), req.location(),
                    req.category(), req.modelName(), req.serialNumber());
        }

        return ResourceResponse.from(resource);   // save() 없이도 반영됨 (변경 감지)
    }

    // 상태 변경. 점검 중·사용 불가로 바꾸면 아직 시작 안 한 예약을 자동 반려
    @Transactional
    public ResourceResponse changeStatus(Long id, ResourceStatusRequest req) {
        Resource resource = findActiveResource(id);
        resource.changeStatus(req.status());

        if (req.status() != ResourceStatus.AVAILABLE) {
            String reason = "자원 상태 변경(" + req.status() + ")으로 인한 자동 반려";
            reservationService.rejectFutureReservations(resource.getId(), reason);
        }
        return ResourceResponse.from(resource);
    }

    // 비활성화(소프트 삭제) + 아직 시작 안 한 예약 자동 반려
    @Transactional
    public void deactivate(Long id) {
        Resource resource = findActiveResource(id);
        resource.deactivate();
        reservationService.rejectFutureReservations(resource.getId(), "자원 비활성화로 인한 자동 반려");
    }

    // ===== 내부 도우미 =====

    // 없거나 비활성이면 404
    private Resource findActiveResource(Long id) {
        return resourceRepository.findById(id)
                .filter(Resource::isActive)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));
    }

    // 유형별 필수값 검사 → 400
    // DTO가 아닌 Service에서 하는 이유: DTO의 어노테이션은 칸 하나만 보고 판단, 이 규칙은 "type 칸이 회의실이면 capacity 칸이 있어야 함"처럼 두 칸을 같이 봐야 함
    // 어노테이션으로 하기 어렵기 때문에 Service에서 if로 검증
    private void validateTypeFields(ResourceType type, ResourceRequest req) {
        if (type == ResourceType.MEETING_ROOM) {
            if (req.capacity() == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "회의실은 수용 인원이 필요합니다.");
            }
        } else {
            if (!StringUtils.hasText(req.category()) || !StringUtils.hasText(req.serialNumber())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "공용 장비는 분류와 관리 번호가 필요합니다.");
            }
        }
    }

}